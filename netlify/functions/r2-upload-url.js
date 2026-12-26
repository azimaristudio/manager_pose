import crypto from 'node:crypto';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB
const MAX_IMAGE_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_CONTENT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
]);

const EXTENSION_BY_TYPE = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'text/plain': 'txt',
  'text/csv': 'csv',
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};

function sanitizeFolder(folder) {
  const cleaned = String(folder || 'uploads')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/_-]+/g, '-')
    .replace(/^[/.-]+|[/.-]+$/g, '')
    .replace(/\/{2,}/g, '/');
  return cleaned || 'uploads';
}

function sanitizeFileName(fileName, contentType) {
  const expectedExt = EXTENSION_BY_TYPE[contentType] || 'bin';
  const raw = String(fileName || `arquivo.${expectedExt}`).trim();
  const base = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 64);

  const safeBase = base || 'media';
  return `${safeBase}.${expectedExt}`;
}

export const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: CORS_HEADERS,
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: 'Method Not Allowed' }),
    };
  }

  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName =
    process.env.R2_BUCKET_NAME?.trim() || process.env.R2_BUCKET?.trim();
  const publicUrlBase = process.env.R2_PUBLIC_URL?.trim()?.replace(/\/+$/, '');

  if (
    !accountId ||
    !accessKeyId ||
    !secretAccessKey ||
    !bucketName ||
    !publicUrlBase
  ) {
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        error:
          'Variáveis de ambiente do Cloudflare R2 não configuradas na Netlify Function.',
      }),
    };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: 'Corpo JSON inválido.' }),
    };
  }

  const contentType = String(body?.contentType || '')
    .trim()
    .toLowerCase();
  if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        error:
          'Tipo de arquivo não suportado. Use JPG, PNG, WebP, MP4, MOV, WebM, PDF, DOC, DOCX, XLS, XLSX, TXT ou CSV.',
      }),
    };
  }

  if (body?.fileSize !== undefined && body?.fileSize !== null) {
    const fileSize = Number(body.fileSize);
    if (!Number.isFinite(fileSize) || fileSize <= 0) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({
          error: 'Tamanho de arquivo inválido.',
        }),
      };
    }

    const isVideo = contentType.startsWith('video/');
    const isImage = contentType.startsWith('image/');
    const maxAllowedBytes = isVideo
      ? MAX_VIDEO_BYTES
      : isImage
      ? MAX_IMAGE_BYTES
      : MAX_DOCUMENT_BYTES;
    if (fileSize > maxAllowedBytes) {
      return {
        statusCode: 400,
        headers: CORS_HEADERS,
        body: JSON.stringify({
          error: isVideo
            ? 'O vídeo excede o limite máximo de 100 MB permitido para upload.'
            : isImage
            ? 'A imagem excede o limite máximo de 25 MB permitido para upload.'
            : 'O documento excede o limite máximo de 25 MB permitido para upload.',
        }),
      };
    }
  }

  const safeFolder = sanitizeFolder(body?.folder || 'uploads');
  const sanitizedFileName = sanitizeFileName(body?.fileName, contentType);
  const randomId = crypto.randomBytes(6).toString('hex');
  const key = `${safeFolder}/${Date.now()}-${randomId}-${sanitizedFileName}`;

  try {
    const s3 = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });

    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 120 });
    const publicUrl = `${publicUrlBase}/${key}`;

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        uploadUrl,
        publicUrl,
        key,
      }),
    };
  } catch (err) {
    console.error('Erro ao gerar URL assinada R2:', err);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        error: 'Não foi possível gerar a URL de upload no Cloudflare R2.',
      }),
    };
  }
};
