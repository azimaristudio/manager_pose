import { isHeicOrHeif } from './imageFileDiagnostics.js';

export const HEIC_CONVERSION_STATUS_MESSAGE =
  'Convertendo imagem HEIC para JPG...';

export const HEIC_CONVERSION_ERROR_MESSAGE =
  'Não foi possível converter a imagem .HEIC/.HEIF para JPG (arquivo corrompido ou variante HEIC incompatível). Salve a foto como JPG ou PNG no seu dispositivo e tente novamente.';

export function isHeicFile(fileOrMeta) {
  if (!fileOrMeta) return false;
  return isHeicOrHeif({
    name: fileOrMeta.name || fileOrMeta.fileName || '',
    type: fileOrMeta.type || fileOrMeta.fileType || '',
  });
}

export function replaceHeicExtensionWithJpg(fileName = 'imagem.jpg') {
  const raw = String(fileName || '').trim();
  if (!raw) return 'imagem.jpg';
  if (/\.heic$/i.test(raw) || /\.heif$/i.test(raw)) {
    return raw.replace(/\.(heic|heif)$/i, '.jpg');
  }
  if (/\.[^/.]+$/.test(raw)) {
    return raw;
  }
  return `${raw}.jpg`;
}

async function tryNativeDecodeToJpegBlob(blob, quality = 0.92) {
  if (!blob || typeof document === 'undefined') return null;

  let bitmap = null;
  let img = null;
  let tempUrl = '';

  try {
    let width = 0;
    let height = 0;

    if (typeof createImageBitmap === 'function') {
      try {
        try {
          bitmap = await createImageBitmap(blob, {
            imageOrientation: 'from-image',
          });
        } catch {
          bitmap = await createImageBitmap(blob);
        }
        width = bitmap.width || 0;
        height = bitmap.height || 0;
      } catch {
        bitmap = null;
      }
    }

    if (!bitmap) {
      tempUrl = URL.createObjectURL(blob);
      img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Native decode failed'));
        image.src = tempUrl;
      });
      width = img.naturalWidth || img.width || 0;
      height = img.naturalHeight || img.height || 0;
    }

    if (!width || !height) return null;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap || img, 0, 0, width, height);

    const jpegBlob = await new Promise((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality);
    });

    return jpegBlob && jpegBlob.size > 0 ? jpegBlob : null;
  } catch {
    return null;
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      bitmap.close();
    }
    if (tempUrl) {
      try {
        URL.revokeObjectURL(tempUrl);
      } catch {
        // ignore
      }
    }
  }
}

function createConversionError() {
  const err = new Error(HEIC_CONVERSION_ERROR_MESSAGE);
  err.code = 'HEIC_CONVERSION_FAILED';
  return err;
}

export async function convertHeicBlobToJpeg(
  blob,
  { fileName = 'imagem.heic', quality = 0.92, skipNativeCheck = false } = {}
) {
  if (!blob || blob.size === 0) {
    throw createConversionError();
  }

  let outputBlob = null;

  if (!skipNativeCheck) {
    outputBlob = await tryNativeDecodeToJpegBlob(blob, quality);
  }

  if (!outputBlob) {
    try {
      const mod = await import('heic2any');
      const heic2any =
        typeof mod === 'function' ? mod : mod?.default || mod?.heic2any;
      if (typeof heic2any !== 'function') {
        throw createConversionError();
      }
      const result = await heic2any({
        blob,
        toType: 'image/jpeg',
        quality,
      });
      outputBlob = Array.isArray(result) ? result[0] : result;
    } catch {
      throw createConversionError();
    }
  }

  if (!outputBlob || typeof outputBlob.size !== 'number' || outputBlob.size === 0) {
    throw createConversionError();
  }

  const nextFileName = replaceHeicExtensionWithJpg(fileName);
  const file = new File([outputBlob], nextFileName, {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });

  return {
    file,
    blob: outputBlob,
    fileName: nextFileName,
    converted: true,
  };
}

export async function ensureBrowserCompatibleImageFile(
  file,
  { quality = 0.92, onConverting } = {}
) {
  if (!file || !isHeicFile(file)) {
    return { file, converted: false };
  }

  onConverting?.(HEIC_CONVERSION_STATUS_MESSAGE);
  const result = await convertHeicBlobToJpeg(file, {
    fileName: file.name || 'imagem.heic',
    quality,
  });

  return {
    file: result.file,
    converted: true,
  };
}
