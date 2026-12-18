import crypto from 'node:crypto';
import {
  S3Client,
  DeleteObjectCommand,
  DeleteObjectsCommand,
} from '@aws-sdk/client-s3';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const ALLOWED_KEY_PREFIXES = [
  'talents/',
  'polas/',
  'composites/',
  'videos/',
  'agencies/',
  'uploads/',
];

const MAX_TARGETS_PER_REQUEST = 500;
const S3_DELETE_CHUNK_SIZE = 1000;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json',
};

let cachedCerts = null;
let cachedCertsExpiresAt = 0;

function decodeBase64Url(segment) {
  const normalized = String(segment || '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const padLength = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLength), 'base64');
}

function parseMaxAgeSeconds(cacheControlHeader) {
  const match = String(cacheControlHeader || '').match(/max-age=(\d+)/i);
  if (!match) return 300;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 300;
}

async function fetchGooglePublicCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cachedCertsExpiresAt) {
    return cachedCerts;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error(
      `Falha ao obter certificados públicos do Firebase (status ${res.status}).`
    );
  }
  const certs = await res.json();
  const maxAgeSec = parseMaxAgeSeconds(res.headers.get('cache-control'));
  cachedCerts = certs;
  cachedCertsExpiresAt = now + maxAgeSec * 1000;
  return certs;
}

async function verifyFirebaseIdToken(idToken, projectId) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) {
    throw new Error('Token de autenticação inválido.');
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(decodeBase64Url(encodedHeader).toString('utf8'));
    payload = JSON.parse(decodeBase64Url(encodedPayload).toString('utf8'));
  } catch {
    throw new Error('Token JWT malformado.');
  }

  if (header?.alg !== 'RS256' || typeof header?.kid !== 'string' || !header.kid) {
    throw new Error('Cabeçalho JWT inválido.');
  }

  let certs = await fetchGooglePublicCerts(false);
  let certPem = certs?.[header.kid];
  if (!certPem) {
    certs = await fetchGooglePublicCerts(true);
    certPem = certs?.[header.kid];
  }
  if (!certPem) {
    throw new Error('Certificado público do token não encontrado.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${encodedHeader}.${encodedPayload}`);
  verifier.end();
  const signatureBytes = decodeBase64Url(encodedSignature);
  const isSignatureValid = verifier.verify(certPem, signatureBytes);
  if (!isSignatureValid) {
    throw new Error('Assinatura do token Firebase inválida.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload?.aud !== projectId) {
    throw new Error('Audience (aud) do token inválida.');
  }
  if (payload?.iss !== expectedIssuer) {
    throw new Error('Issuer (iss) do token inválido.');
  }
  if (typeof payload?.sub !== 'string' || !payload.sub.trim()) {
    throw new Error('Subject (sub) do token ausente.');
  }
  if (typeof payload?.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Token expirado.');
  }
  if (typeof payload?.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Token emitido no futuro.');
  }
  if (
    payload?.auth_time !== undefined &&
    (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + 300)
  ) {
    throw new Error('auth_time do token inválido.');
  }

  return payload;
}

function isAllowedObjectKey(key) {
  if (!key || typeof key !== 'string') return false;
  if (key.includes('..') || key.includes('\\')) return false;
  // Reject ASCII control characters
  for (let i = 0; i < key.length; i += 1) {
    if (key.charCodeAt(i) < 32) return false;
  }
  return ALLOWED_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

export function parseR2TargetKey(rawTarget, publicUrlBase) {
  if (typeof rawTarget !== 'string') return null;
  const trimmed = rawTarget.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('blob:') || lower.startsWith('data:')) {
    return null;
  }

  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    if (!publicUrlBase) return null;
    let targetUrl;
    let baseUrl;
    try {
      targetUrl = new URL(trimmed);
      baseUrl = new URL(publicUrlBase);
    } catch {
      return null;
    }

    if (targetUrl.origin !== baseUrl.origin) {
      return null;
    }

    const basePath = decodeURIComponent(baseUrl.pathname || '').replace(/\/+$/, '');
    const targetPath = decodeURIComponent(targetUrl.pathname || '');

    let relativeKey = targetPath;
    if (basePath && basePath !== '/') {
      if (!targetPath.startsWith(`${basePath}/`)) {
        return null;
      }
      relativeKey = targetPath.slice(basePath.length);
    }

    const normalizedKey = relativeKey.replace(/^\/+/, '');
    return isAllowedObjectKey(normalizedKey) ? normalizedKey : null;
  }

  const normalizedKey = trimmed.replace(/^\/+/, '');
  return isAllowedObjectKey(normalizedKey) ? normalizedKey : null;
}

function collectRawTargets(body) {
  const list = [];
  const append = (val) => {
    if (typeof val === 'string') {
      list.push(val);
    } else if (Array.isArray(val)) {
      val.forEach((item) => {
        if (typeof item === 'string') list.push(item);
      });
    }
  };
  append(body?.targets);
  append(body?.urls);
  append(body?.keys);
  return Array.from(new Set(list.map((s) => s.trim()).filter(Boolean)));
}

function isNotFoundError(err) {
  const code = String(err?.name || err?.Code || err?.code || '');
  const status = err?.$metadata?.httpStatusCode;
  return code === 'NoSuchKey' || code === 'NotFound' || status === 404;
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
  const firebaseProjectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim();

  if (
    !accountId ||
    !accessKeyId ||
    !secretAccessKey ||
    !bucketName ||
    !publicUrlBase ||
    !firebaseProjectId
  ) {
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        error:
          'Variáveis de ambiente do Cloudflare R2 ou Firebase não configuradas na Netlify Function.',
      }),
    };
  }

  const authHeader =
    event.headers?.authorization || event.headers?.Authorization || '';
  const bearerMatch = String(authHeader).match(/^Bearer\s+(.+)$/i);
  if (!bearerMatch?.[1]) {
    return {
      statusCode: 401,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        error: 'Token de autenticação Firebase ausente.',
      }),
    };
  }

  try {
    await verifyFirebaseIdToken(bearerMatch[1].trim(), firebaseProjectId);
  } catch (authErr) {
    return {
      statusCode: 401,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        error: authErr?.message || 'Não autorizado.',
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

  const rawTargets = collectRawTargets(body);
  if (rawTargets.length > MAX_TARGETS_PER_REQUEST) {
    return {
      statusCode: 400,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        error: `Limite máximo de ${MAX_TARGETS_PER_REQUEST} objetos por requisição excedido.`,
      }),
    };
  }

  const validKeysSet = new Set();
  const ignored = [];

  rawTargets.forEach((raw) => {
    const key = parseR2TargetKey(raw, publicUrlBase);
    if (key) {
      validKeysSet.add(key);
    } else {
      ignored.push(raw);
    }
  });

  const validKeys = Array.from(validKeysSet);
  const deleted = [];
  const notFound = [];
  const failed = [];

  if (validKeys.length === 0) {
    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        ok: true,
        deleted,
        notFound,
        ignored,
        failed,
      }),
    };
  }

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

  try {
    if (validKeys.length === 1) {
      const singleKey = validKeys[0];
      try {
        await s3.send(
          new DeleteObjectCommand({
            Bucket: bucketName,
            Key: singleKey,
          })
        );
        deleted.push(singleKey);
      } catch (err) {
        if (isNotFoundError(err)) {
          notFound.push(singleKey);
        } else {
          failed.push({
            key: singleKey,
            error: err?.message || 'Erro ao excluir objeto no R2.',
          });
        }
      }
    } else {
      for (let i = 0; i < validKeys.length; i += S3_DELETE_CHUNK_SIZE) {
        const chunk = validKeys.slice(i, i + S3_DELETE_CHUNK_SIZE);
        const result = await s3.send(
          new DeleteObjectsCommand({
            Bucket: bucketName,
            Delete: {
              Objects: chunk.map((Key) => ({ Key })),
              Quiet: false,
            },
          })
        );

        (result?.Deleted || []).forEach((item) => {
          if (item?.Key) deleted.push(item.Key);
        });

        (result?.Errors || []).forEach((errItem) => {
          const errKey = errItem?.Key || '';
          if (errItem?.Code === 'NoSuchKey') {
            if (errKey) notFound.push(errKey);
          } else {
            failed.push({
              key: errKey,
              error: errItem?.Message || errItem?.Code || 'Erro ao excluir objeto no R2.',
            });
          }
        });
      }
    }

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        ok: failed.length === 0,
        deleted,
        notFound,
        ignored,
        failed,
      }),
    };
  } catch (err) {
    console.error('Erro ao excluir objetos no Cloudflare R2:', err);
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({
        error: 'Não foi possível excluir os arquivos no Cloudflare R2.',
      }),
    };
  }
};
