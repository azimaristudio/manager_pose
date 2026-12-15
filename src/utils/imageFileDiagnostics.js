export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const SUPPORTED_IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'bmp',
  'avif',
]);

const UNSUPPORTED_EXPLICIT_IMAGE_MIMES = new Set([
  'image/svg+xml',
  'image/tiff',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);

const DEFAULT_DECODE_ERROR_MSG =
  'O navegador não conseguiu decodificar os dados desta imagem (arquivo possivelmente corrompido ou formato incompatível). Tente outra foto ou salve-a novamente como JPG ou PNG.';

const CORS_ERROR_MSG =
  'Esta foto externa bloqueia edição direta por CORS. Selecione o arquivo novamente no seu dispositivo para recortar ou girar.';

export function formatBytesPtBr(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '0 bytes';
  if (num < 1024) return `${num} bytes`;
  if (num < 1024 * 1024) {
    return `${Math.round(num / 1024)} KB`;
  }
  const mb = num / (1024 * 1024);
  const formatted = Number.isInteger(mb)
    ? String(mb)
    : mb.toFixed(1).replace('.', ',').replace(/,0$/, '');
  return `${formatted} MB`;
}

export function getFileExtension(fileName = '') {
  const clean = String(fileName || '').trim().split('?')[0];
  const match = clean.match(/\.([a-zA-Z0-9]+)$/);
  return match ? match[1].toLowerCase() : '';
}

export function isHeicOrHeif({ name = '', type = '' } = {}) {
  const normalizedType = String(type || '').trim().toLowerCase();
  const ext = getFileExtension(name);
  return (
    normalizedType.includes('heic') ||
    normalizedType.includes('heif') ||
    ext === 'heic' ||
    ext === 'heif'
  );
}

export function validateImageFile(
  file,
  { maxBytes = MAX_IMAGE_UPLOAD_BYTES, allowHeic = false } = {}
) {
  if (!file) {
    return {
      ok: false,
      code: 'EMPTY_FILE',
      message:
        'Nenhum arquivo de imagem válido foi selecionado. Escolha uma foto no seu dispositivo.',
    };
  }

  const name = String(file.name || '');
  const type = String(file.type || '').trim().toLowerCase();
  const size = typeof file.size === 'number' ? file.size : null;

  if (size === 0) {
    return {
      ok: false,
      code: 'EMPTY_FILE',
      message:
        'O arquivo selecionado está vazio ou corrompido (0 bytes). Escolha outra foto no seu dispositivo.',
    };
  }

  const isHeic = isHeicOrHeif({ name, type });
  if (isHeic && !allowHeic) {
    return {
      ok: false,
      code: 'UNSUPPORTED_HEIC',
      message:
        'Formato .HEIC/.HEIF não é suportado diretamente por este navegador/editor. Converta ou salve a foto como JPG ou PNG (no iPhone: exporte como JPEG ou use Ajustes > Câmera > Formatos > Mais Compatível).',
    };
  }

  const ext = getFileExtension(name);
  const isImageMime = type.startsWith('image/');
  const isBlockedImageMime = UNSUPPORTED_EXPLICIT_IMAGE_MIMES.has(type);
  const isSupportedExt = SUPPORTED_IMAGE_EXTENSIONS.has(ext) || (allowHeic && isHeic);

  if (
    !isHeic &&
    (isBlockedImageMime ||
      (type && !isImageMime) ||
      (!type && ext && !isSupportedExt))
  ) {
    const receivedLabel = type
      ? type
      : ext
        ? `.${ext.toUpperCase()}`
        : '';
    return {
      ok: false,
      code: 'UNSUPPORTED_FORMAT',
      message: receivedLabel
        ? `Formato de arquivo não suportado (${receivedLabel}). Envie uma imagem em JPG, PNG ou WEBP.`
        : 'Formato de arquivo não suportado. Envie uma imagem em JPG, PNG ou WEBP.',
    };
  }

  if (typeof size === 'number' && size > maxBytes) {
    return {
      ok: false,
      code: 'FILE_TOO_LARGE',
      message: `Imagem muito grande (${formatBytesPtBr(size)}). O limite máximo é ${formatBytesPtBr(maxBytes)}. Reduza o tamanho ou escolha outra foto.`,
    };
  }

  return { ok: true };
}

export function diagnoseImageLoadError({
  url = '',
  fileName = '',
  fileType = '',
  fileSize = null,
  error = null,
  maxBytes = MAX_IMAGE_UPLOAD_BYTES,
} = {}) {
  if (error?.code === 'HEIC_CONVERSION_FAILED' && error?.message) {
    return error.message;
  }

  if (isHeicOrHeif({ name: fileName, type: fileType })) {
    return validateImageFile(
      { name: fileName, type: fileType, size: fileSize ?? 1 },
      { maxBytes }
    ).message;
  }

  if (fileSize === 0) {
    return validateImageFile(
      { name: fileName, type: fileType, size: 0 },
      { maxBytes }
    ).message;
  }

  if (typeof fileSize === 'number' && fileSize > maxBytes) {
    return validateImageFile(
      { name: fileName, type: fileType, size: fileSize },
      { maxBytes }
    ).message;
  }

  if (fileType || fileName) {
    const check = validateImageFile(
      { name: fileName, type: fileType, size: fileSize ?? 1 },
      { maxBytes }
    );
    if (!check.ok) {
      return check.message;
    }
  }

  const rawMsg = String(error?.message || '');
  const lowerMsg = rawMsg.toLowerCase();
  if (
    error?.name === 'SecurityError' ||
    lowerMsg.includes('tainted') ||
    lowerMsg.includes('cross-origin') ||
    lowerMsg.includes('cors')
  ) {
    return CORS_ERROR_MSG;
  }

  const isRemoteHttp = /^https?:\/\//i.test(String(url || '').trim());
  if (isRemoteHttp) {
    return 'Não foi possível carregar esta foto externa (erro de rede ou bloqueio CORS do servidor). Selecione o arquivo novamente no seu dispositivo.';
  }

  if (
    rawMsg &&
    !lowerMsg.includes('não foi possível carregar a imagem selecionada') &&
    !lowerMsg.includes('não foi possível carregar a prévia') &&
    (lowerMsg.includes('heic') ||
      lowerMsg.includes('limite') ||
      lowerMsg.includes('formato') ||
      lowerMsg.includes('vazio') ||
      lowerMsg.includes('corrompid') ||
      lowerMsg.includes('canvas') ||
      lowerMsg.includes('recorte') ||
      lowerMsg.includes('decodific'))
  ) {
    return rawMsg;
  }

  return DEFAULT_DECODE_ERROR_MSG;
}
