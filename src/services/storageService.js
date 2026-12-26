import imageCompression from 'browser-image-compression';
import { auth } from '../firebase';

export const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024; // 25 MB
export const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
]);

const VIDEO_TYPE_BY_EXTENSION = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
};
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_DOCUMENT_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const DOCUMENT_ACCEPT_ATTR =
  '.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.jpg,.jpeg,.png,.webp';

const DOCUMENT_TYPE_BY_EXTENSION = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  txt: 'text/plain',
  csv: 'text/csv',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function replaceExtension(filename, newExt) {
  const base = String(filename || 'media').replace(/\.[^.]+$/, '');
  return `${base || 'media'}.${newExt}`;
}

export const IMAGE_COMPRESSION_PRESETS = {
  photo: { maxWidthOrHeight: 1600, initialQuality: 0.82, maxSizeMB: 0.4 },
  composite: { maxWidthOrHeight: 2200, initialQuality: 0.88, maxSizeMB: 1.2 },
};
const SKIP_WEBP_BELOW_BYTES = 150 * 1024;

async function tryCompress(file, preset, mimeType) {
  try {
    const blob = await imageCompression(file, {
      ...preset,
      useWebWorker: true,
      fileType: mimeType,
    });
    if (blob && blob.type === mimeType) return blob;
  } catch (err) {
    console.warn(`[storageService] Compressão ${mimeType} falhou:`, err);
  }
  return null;
}

async function compressEditorialImage(file, presetName = 'photo') {
  const preset =
    IMAGE_COMPRESSION_PRESETS[presetName] || IMAGE_COMPRESSION_PRESETS.photo;

  if (file.type === 'image/webp' && file.size < SKIP_WEBP_BELOW_BYTES) {
    return file;
  }

  let blob = await tryCompress(file, preset, 'image/webp');
  let ext = 'webp';
  if (!blob) {
    blob = await tryCompress(file, preset, 'image/jpeg');
    ext = 'jpg';
  }

  if (!blob) {
    console.warn(
      '[storageService] Compressão falhou; enviando arquivo original.'
    );
    return file;
  }

  if (blob.size > file.size && ALLOWED_IMAGE_TYPES.has(file.type)) {
    return file;
  }

  return new File([blob], replaceExtension(file.name, ext), {
    type: blob.type,
    lastModified: Date.now(),
  });
}

function createUnavailableError(message) {
  const err = new Error(message);
  err.code = 'R2_ENDPOINT_UNAVAILABLE';
  return err;
}

export async function uploadMediaToR2(file, folder = 'talents', options = {}) {
  if (!file) {
    throw new Error('Nenhum arquivo foi informado para upload.');
  }

  let finalFile = file;
  let rawType = String(file.type || '').trim().toLowerCase();
  if (!rawType && file.name) {
    const ext = String(file.name).split('.').pop()?.toLowerCase();
    if (ext && VIDEO_TYPE_BY_EXTENSION[ext]) {
      rawType = VIDEO_TYPE_BY_EXTENSION[ext];
    }
  }

  if (rawType.startsWith('image/')) {
    const preset =
      options.preset || (folder === 'composites' ? 'composite' : 'photo');
    finalFile = await compressEditorialImage(file, preset);
  } else if (rawType.startsWith('video/')) {
    if (!ALLOWED_VIDEO_TYPES.has(rawType)) {
      throw new Error(
        'Formato de vídeo não suportado. Utilize MP4, MOV ou WebM.'
      );
    }
    if (file.size > MAX_VIDEO_BYTES) {
      throw new Error(
        'O vídeo excede o limite máximo de 100 MB permitido para upload.'
      );
    }
  } else {
    throw new Error(
      'Tipo de arquivo inválido. Envie apenas imagens (JPG, PNG, WebP) ou vídeos (MP4, MOV, WebM).'
    );
  }

  const finalContentType = String(finalFile.type || rawType)
    .trim()
    .toLowerCase();

  if (
    rawType.startsWith('image/') &&
    !ALLOWED_IMAGE_TYPES.has(finalContentType)
  ) {
    throw new Error(
      'Formato de imagem não suportado. Utilize JPG, PNG ou WebP.'
    );
  }

  let presignRes;
  try {
    presignRes = await fetch('/.netlify/functions/r2-upload-url', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fileName: finalFile.name,
        contentType: finalContentType,
        fileSize: finalFile.size,
        folder,
      }),
    });
  } catch {
    throw createUnavailableError(
      'Serviço /.netlify/functions/r2-upload-url inacessível.'
    );
  }

  const resContentType =
    presignRes.headers.get('content-type')?.toLowerCase() || '';

  // Em `npm run dev` local sem Netlify CLI, rotas desconhecidas retornam 404 ou index.html (text/html)
  if (presignRes.status === 404 || !resContentType.includes('application/json')) {
    throw createUnavailableError(
      'Netlify Function de upload R2 indisponível neste ambiente. Use "netlify dev" para testar uploads localmente.'
    );
  }

  let presignData = null;
  try {
    presignData = await presignRes.json();
  } catch {
    throw createUnavailableError(
      'Resposta inválida ao solicitar URL assinada do R2.'
    );
  }

  if (!presignRes.ok || !presignData?.uploadUrl || !presignData?.publicUrl) {
    throw new Error(
      presignData?.error ||
        `Falha ao gerar URL de upload para o Cloudflare R2 (status ${presignRes.status}).`
    );
  }

  if (typeof options.onProgress === 'function') {
    await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', presignData.uploadUrl);
      xhr.setRequestHeader('Content-Type', finalContentType);
      xhr.upload.onprogress = (progressEvent) => {
        if (progressEvent.lengthComputable && progressEvent.total > 0) {
          const pct = Math.min(
            100,
            Math.max(0, Math.round((progressEvent.loaded / progressEvent.total) * 100))
          );
          options.onProgress(pct);
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          options.onProgress(100);
          resolve();
        } else {
          reject(
            new Error(
              `Falha ao enviar mídia diretamente para o Cloudflare R2 (status ${xhr.status}).`
            )
          );
        }
      };
      xhr.onerror = () => {
        reject(
          new Error('Erro de rede ao enviar mídia diretamente para o Cloudflare R2.')
        );
      };
      xhr.send(finalFile);
    });
  } else {
    const putRes = await fetch(presignData.uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': finalContentType,
      },
      body: finalFile,
    });

    if (!putRes.ok) {
      throw new Error(
        `Falha ao enviar mídia diretamente para o Cloudflare R2 (status ${putRes.status}).`
      );
    }
  }

  if (options.returnMetadata === true) {
    return {
      publicUrl: presignData.publicUrl,
      key: presignData.key || null,
      contentType: finalContentType,
      size: finalFile.size,
    };
  }

  return presignData.publicUrl;
}

/**
 * Uploads an agency document (PDF, DOC/DOCX, XLS/XLSX, TXT, CSV, or image)
 * to Cloudflare R2 via the presigned Netlify Function, returning metadata.
 */
export async function uploadDocumentToR2(
  file,
  folder = 'documents',
  options = {}
) {
  if (!file) {
    throw new Error('Nenhum arquivo foi selecionado para upload.');
  }

  let rawType = String(file.type || '').trim().toLowerCase();
  if (!rawType || !ALLOWED_DOCUMENT_TYPES.has(rawType)) {
    const ext = String(file.name || '').split('.').pop()?.toLowerCase();
    if (ext && DOCUMENT_TYPE_BY_EXTENSION[ext]) {
      rawType = DOCUMENT_TYPE_BY_EXTENSION[ext];
    }
  }

  if (!ALLOWED_DOCUMENT_TYPES.has(rawType)) {
    throw new Error(
      'Formato de documento não suportado. Use PDF, DOC, DOCX, XLS, XLSX, TXT, CSV, JPG, PNG ou WebP.'
    );
  }

  if (file.size > MAX_DOCUMENT_BYTES) {
    throw new Error(
      'O documento excede o limite máximo de 25 MB permitido para upload.'
    );
  }

  let finalFile = file;
  if (rawType.startsWith('image/')) {
    finalFile = await compressEditorialImage(file, options.preset || 'photo');
  }

  const finalContentType = String(finalFile.type || rawType)
    .trim()
    .toLowerCase();

  let presignRes;
  try {
    presignRes = await fetch('/.netlify/functions/r2-upload-url', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fileName: finalFile.name || file.name,
        contentType: finalContentType,
        fileSize: finalFile.size,
        folder,
      }),
    });
  } catch {
    throw createUnavailableError(
      'Serviço /.netlify/functions/r2-upload-url inacessível.'
    );
  }

  const resContentType =
    presignRes.headers.get('content-type')?.toLowerCase() || '';

  if (presignRes.status === 404 || !resContentType.includes('application/json')) {
    throw createUnavailableError(
      'Netlify Function de upload R2 indisponível neste ambiente. Use "netlify dev" para testar uploads localmente.'
    );
  }

  let presignData = null;
  try {
    presignData = await presignRes.json();
  } catch {
    throw createUnavailableError(
      'Resposta inválida ao solicitar URL assinada do R2.'
    );
  }

  if (!presignRes.ok || !presignData?.uploadUrl || !presignData?.publicUrl) {
    throw new Error(
      presignData?.error ||
        `Falha ao gerar URL de upload para o Cloudflare R2 (status ${presignRes.status}).`
    );
  }

  if (typeof options.onProgress === 'function') {
    await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', presignData.uploadUrl);
      xhr.setRequestHeader('Content-Type', finalContentType);
      xhr.upload.onprogress = (progressEvent) => {
        if (progressEvent.lengthComputable && progressEvent.total > 0) {
          const pct = Math.min(
            100,
            Math.max(
              0,
              Math.round((progressEvent.loaded / progressEvent.total) * 100)
            )
          );
          options.onProgress(pct);
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          options.onProgress(100);
          resolve();
        } else {
          reject(
            new Error(
              `Falha ao enviar documento para o Cloudflare R2 (status ${xhr.status}).`
            )
          );
        }
      };
      xhr.onerror = () => {
        reject(
          new Error('Erro de rede ao enviar documento para o Cloudflare R2.')
        );
      };
      xhr.send(finalFile);
    });
  } else {
    const putRes = await fetch(presignData.uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': finalContentType,
      },
      body: finalFile,
    });

    if (!putRes.ok) {
      throw new Error(
        `Falha ao enviar documento para o Cloudflare R2 (status ${putRes.status}).`
      );
    }
  }

  return {
    publicUrl: presignData.publicUrl,
    key: presignData.key || null,
    contentType: finalContentType,
    size: finalFile.size,
    fileName: file.name || finalFile.name || 'documento',
  };
}

const R2_DELETE_CHUNK_SIZE = 200;

export function isDeletableR2Target(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('blob:') ||
    lower.startsWith('data:') ||
    lower.includes('cloudinary.com')
  ) {
    return false;
  }
  return true;
}

/**
 * Deletes one or more Cloudflare R2 objects (by public URL or object key)
 * via the authenticated `r2-delete-object` Netlify Function.
 * Never throws so Firestore operations and UI state are never blocked.
 */
export async function deleteMediaFromR2(urlsOrKeys = []) {
  const rawList = Array.isArray(urlsOrKeys) ? urlsOrKeys : [urlsOrKeys];
  const targets = Array.from(
    new Set(
      rawList
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(isDeletableR2Target)
    )
  );

  if (targets.length === 0) {
    return {
      ok: true,
      deleted: [],
      notFound: [],
      ignored: [],
      failed: [],
      skipped: true,
    };
  }

  let idToken = '';
  try {
    idToken = (await auth.currentUser?.getIdToken?.()) || '';
  } catch (err) {
    console.warn('[storageService] Falha ao obter token Firebase para exclusão R2:', err);
  }

  if (!idToken) {
    console.warn(
      '[storageService] Usuário não autenticado; exclusão R2 ignorada.'
    );
    return {
      ok: false,
      unavailable: true,
      deleted: [],
      notFound: [],
      ignored: [],
      failed: [],
    };
  }

  const aggregated = {
    ok: true,
    unavailable: false,
    deleted: [],
    notFound: [],
    ignored: [],
    failed: [],
  };

  for (let i = 0; i < targets.length; i += R2_DELETE_CHUNK_SIZE) {
    const chunk = targets.slice(i, i + R2_DELETE_CHUNK_SIZE);
    let res;
    try {
      res = await fetch('/.netlify/functions/r2-delete-object', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ targets: chunk }),
      });
    } catch (err) {
      console.warn(
        '[storageService] Endpoint /.netlify/functions/r2-delete-object inacessível:',
        err
      );
      return {
        ...aggregated,
        ok: false,
        unavailable: true,
      };
    }

    const resContentType = res.headers.get('content-type')?.toLowerCase() || '';
    if (res.status === 404 || !resContentType.includes('application/json')) {
      console.warn(
        '[storageService] Netlify Function de exclusão R2 indisponível neste ambiente.'
      );
      return {
        ...aggregated,
        ok: false,
        unavailable: true,
      };
    }

    let data = null;
    try {
      data = await res.json();
    } catch {
      console.warn('[storageService] Resposta inválida da exclusão R2.');
      return {
        ...aggregated,
        ok: false,
        unavailable: true,
      };
    }

    if (!res.ok) {
      console.warn(
        `[storageService] Falha na exclusão R2 (status ${res.status}):`,
        data?.error || 'Erro desconhecido'
      );
      aggregated.ok = false;
      chunk.forEach((target) => {
        aggregated.failed.push({
          key: target,
          error: data?.error || `HTTP ${res.status}`,
        });
      });
      continue;
    }

    if (Array.isArray(data?.deleted)) aggregated.deleted.push(...data.deleted);
    if (Array.isArray(data?.notFound)) aggregated.notFound.push(...data.notFound);
    if (Array.isArray(data?.ignored)) aggregated.ignored.push(...data.ignored);
    if (Array.isArray(data?.failed) && data.failed.length > 0) {
      aggregated.failed.push(...data.failed);
      aggregated.ok = false;
    }
  }

  return aggregated;
}
