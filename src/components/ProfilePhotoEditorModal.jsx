import React, { useCallback, useEffect, useRef, useState } from 'react';
import Cropper from 'react-easy-crop';
import 'react-easy-crop/react-easy-crop.css';
import {
  AlertCircle,
  Check,
  Crop,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  X,
} from 'lucide-react';
import {
  MAX_IMAGE_UPLOAD_BYTES,
  diagnoseImageLoadError,
  validateImageFile,
} from '../utils/imageFileDiagnostics';
import {
  HEIC_CONVERSION_STATUS_MESSAGE,
  convertHeicBlobToJpeg,
  isHeicFile,
  replaceHeicExtensionWithJpg,
} from '../utils/heicConverter';

function createImage(url, meta = {}) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const isRemoteHttp = /^https?:\/\//i.test(String(url || '').trim());
    if (isRemoteHttp) {
      image.crossOrigin = 'anonymous';
    }
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', () => {
      reject(
        new Error(
          diagnoseImageLoadError({
            url,
            fileName: meta.fileName,
            fileType: meta.fileType,
            fileSize: meta.fileSize,
          })
        )
      );
    });
    image.src = url;
  });
}

function getRadianAngle(degreeValue) {
  return (degreeValue * Math.PI) / 180;
}

function rotateSize(width, height, rotation) {
  const rotRad = getRadianAngle(rotation);
  return {
    width:
      Math.abs(Math.cos(rotRad) * width) + Math.abs(Math.sin(rotRad) * height),
    height:
      Math.abs(Math.sin(rotRad) * width) + Math.abs(Math.cos(rotRad) * height),
  };
}

function normalizeFileName(rawName) {
  const base = String(rawName || 'foto-perfil')
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'foto-perfil'}.jpg`;
}

const MAX_PREVIEW_DIMENSION = 2000;

async function preparePreviewImage(
  rawSrc,
  meta = {},
  { onStatusChange } = {}
) {
  const srcStr = String(rawSrc || '').trim();
  if (!srcStr) {
    throw new Error(diagnoseImageLoadError(meta));
  }

  if (meta.fileSize !== null && meta.fileSize !== undefined) {
    const precheck = validateImageFile(
      {
        name: meta.fileName || '',
        type: meta.fileType || '',
        size: meta.fileSize,
      },
      { maxBytes: MAX_IMAGE_UPLOAD_BYTES, allowHeic: true }
    );
    if (!precheck.ok) {
      throw new Error(precheck.message);
    }
  } else if (meta.fileType || meta.fileName) {
    const precheck = validateImageFile(
      {
        name: meta.fileName || '',
        type: meta.fileType || '',
        size: 1,
      },
      { maxBytes: MAX_IMAGE_UPLOAD_BYTES, allowHeic: true }
    );
    if (!precheck.ok) {
      throw new Error(precheck.message);
    }
  }

  // Remote HTTP(S) URLs are passed directly (CORS rules apply at export time)
  if (/^https?:\/\//i.test(srcStr)) {
    return {
      url: srcStr,
      isManaged: false,
      resolvedFileName: meta.fileName || 'foto-perfil.jpg',
    };
  }

  let bitmap = null;
  let fallbackImg = null;
  let width = 0;
  let height = 0;
  let inspectedBlobType = meta.fileType || '';
  let inspectedBlobSize = meta.fileSize ?? null;
  let activeSrc = srcStr;
  let activeBlob = null;
  let activeFileName = meta.fileName || 'foto-perfil.jpg';
  let wasConvertedFromHeic = false;
  let tempDecodedUrl = '';

  const revokeTempUrl = () => {
    if (tempDecodedUrl) {
      try {
        URL.revokeObjectURL(tempDecodedUrl);
      } catch {
        // ignore
      }
      tempDecodedUrl = '';
    }
  };

  try {
    const response = await fetch(srcStr);
    const blob = await response.blob();
    activeBlob = blob;
    inspectedBlobType = blob.type || inspectedBlobType;
    inspectedBlobSize = typeof blob.size === 'number' ? blob.size : inspectedBlobSize;

    const blobValidation = validateImageFile(
      {
        name: meta.fileName || '',
        type: inspectedBlobType,
        size: inspectedBlobSize ?? 1,
      },
      { maxBytes: MAX_IMAGE_UPLOAD_BYTES, allowHeic: true }
    );
    if (!blobValidation.ok) {
      throw new Error(blobValidation.message);
    }

    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(blob, {
          imageOrientation: 'from-image',
        });
      } catch {
        bitmap = await createImageBitmap(blob);
      }
      width = bitmap.width;
      height = bitmap.height;
    }
  } catch (err) {
    if (
      err?.message &&
      (err.message.includes('HEIC') ||
        err.message.includes('limite') ||
        err.message.includes('Formato') ||
        err.message.includes('vazio'))
    ) {
      throw err;
    }
    bitmap = null;
  }

  if (!bitmap) {
    try {
      fallbackImg = await createImage(srcStr, {
        fileName: meta.fileName,
        fileType: inspectedBlobType,
        fileSize: inspectedBlobSize,
      });
      width = fallbackImg.naturalWidth || fallbackImg.width || 0;
      height = fallbackImg.naturalHeight || fallbackImg.height || 0;
    } catch (nativeErr) {
      if (
        activeBlob &&
        isHeicFile({ name: meta.fileName, type: inspectedBlobType })
      ) {
        onStatusChange?.('converting-heic');
        const converted = await convertHeicBlobToJpeg(activeBlob, {
          fileName: meta.fileName || 'foto-perfil.heic',
          quality: 0.92,
          skipNativeCheck: true,
        });
        wasConvertedFromHeic = true;
        activeBlob = converted.blob;
        activeFileName = converted.fileName;
        inspectedBlobType = 'image/jpeg';
        inspectedBlobSize = converted.blob.size;
        tempDecodedUrl = URL.createObjectURL(converted.blob);
        activeSrc = tempDecodedUrl;

        if (typeof createImageBitmap === 'function') {
          try {
            try {
              bitmap = await createImageBitmap(converted.blob, {
                imageOrientation: 'from-image',
              });
            } catch {
              bitmap = await createImageBitmap(converted.blob);
            }
            width = bitmap.width;
            height = bitmap.height;
          } catch {
            bitmap = null;
          }
        }

        if (!bitmap) {
          fallbackImg = await createImage(tempDecodedUrl, {
            fileName: activeFileName,
            fileType: inspectedBlobType,
            fileSize: inspectedBlobSize,
          });
          width = fallbackImg.naturalWidth || fallbackImg.width || 0;
          height = fallbackImg.naturalHeight || fallbackImg.height || 0;
        }
      } else {
        throw nativeErr;
      }
    }
  }

  if (!width || !height) {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
    revokeTempUrl();
    throw new Error(
      diagnoseImageLoadError({
        url: activeSrc,
        fileName: activeFileName,
        fileType: inspectedBlobType,
        fileSize: inspectedBlobSize,
      })
    );
  }

  const maxSide = Math.max(width, height);
  if (maxSide <= MAX_PREVIEW_DIMENSION) {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
    if (wasConvertedFromHeic && tempDecodedUrl) {
      return {
        url: tempDecodedUrl,
        isManaged: true,
        resolvedFileName: activeFileName,
      };
    }
    return {
      url: srcStr,
      isManaged: false,
      resolvedFileName: replaceHeicExtensionWithJpg(activeFileName),
    };
  }

  const scale = MAX_PREVIEW_DIMENSION / maxSide;
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    if (bitmap && typeof bitmap.close === 'function') bitmap.close();
    if (wasConvertedFromHeic && tempDecodedUrl) {
      return {
        url: tempDecodedUrl,
        isManaged: true,
        resolvedFileName: activeFileName,
      };
    }
    return {
      url: srcStr,
      isManaged: false,
      resolvedFileName: replaceHeicExtensionWithJpg(activeFileName),
    };
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap || fallbackImg, 0, 0, targetWidth, targetHeight);

  if (bitmap && typeof bitmap.close === 'function') {
    bitmap.close();
  }

  const downscaledBlob = await new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92);
  });

  if (!downscaledBlob) {
    if (wasConvertedFromHeic && tempDecodedUrl) {
      return {
        url: tempDecodedUrl,
        isManaged: true,
        resolvedFileName: activeFileName,
      };
    }
    return {
      url: srcStr,
      isManaged: false,
      resolvedFileName: replaceHeicExtensionWithJpg(activeFileName),
    };
  }

  revokeTempUrl();

  return {
    url: URL.createObjectURL(downscaledBlob),
    isManaged: true,
    resolvedFileName: replaceHeicExtensionWithJpg(activeFileName),
  };
}

export async function getCroppedImg(
  imageSrc,
  pixelCrop,
  rotation = 0,
  {
    fileName = 'foto-perfil.jpg',
    maxWidth = 1200,
    quality = 0.92,
  } = {}
) {
  if (!imageSrc || !pixelCrop || !pixelCrop.width || !pixelCrop.height) {
    throw new Error('Selecione uma área válida para recortar.');
  }

  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Navegador sem suporte para edição em Canvas.');
  }

  const rotRad = getRadianAngle(rotation);
  const { width: bBoxWidth, height: bBoxHeight } = rotateSize(
    image.width,
    image.height,
    rotation
  );

  canvas.width = Math.max(1, Math.round(bBoxWidth));
  canvas.height = Math.max(1, Math.round(bBoxHeight));

  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(rotRad);
  ctx.translate(-image.width / 2, -image.height / 2);
  ctx.drawImage(image, 0, 0);

  const safeCropWidth = Math.max(1, Math.round(pixelCrop.width));
  const safeCropHeight = Math.max(1, Math.round(pixelCrop.height));

  const scale = safeCropWidth > maxWidth ? maxWidth / safeCropWidth : 1;
  const targetWidth = Math.max(1, Math.round(safeCropWidth * scale));
  const targetHeight = Math.max(1, Math.round(safeCropHeight * scale));

  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = targetWidth;
  outputCanvas.height = targetHeight;
  const outCtx = outputCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('Não foi possível inicializar o canvas de saída.');
  }

  // White base prevents black artifacts when exporting transparent PNGs as JPEG
  outCtx.fillStyle = '#FFFFFF';
  outCtx.fillRect(0, 0, targetWidth, targetHeight);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';

  try {
    outCtx.drawImage(
      canvas,
      Math.round(pixelCrop.x),
      Math.round(pixelCrop.y),
      safeCropWidth,
      safeCropHeight,
      0,
      0,
      targetWidth,
      targetHeight
    );

    const blob = await new Promise((resolve, reject) => {
      try {
        outputCanvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error('Falha ao gerar arquivo recortado.'));
          },
          'image/jpeg',
          quality
        );
      } catch (err) {
        reject(err);
      }
    });

    const croppedFile = new File([blob], normalizeFileName(fileName), {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
    const previewUrl = URL.createObjectURL(croppedFile);
    return { file: croppedFile, previewUrl };
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    if (
      err?.name === 'SecurityError' ||
      msg.includes('tainted') ||
      msg.includes('cross-origin') ||
      msg.includes('cors')
    ) {
      throw new Error(
        'Esta foto externa bloqueia edição direta por CORS. Selecione o arquivo novamente no seu dispositivo para recortar ou girar.'
      );
    }
    throw err;
  }
}

export default function ProfilePhotoEditorModal({
  isOpen,
  imageSrc,
  fileName = 'foto-perfil.jpg',
  fileType = '',
  fileSize = null,
  onCancel,
  onApply,
  onError,
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewStatus, setPreviewStatus] = useState('loading'); // 'loading' | 'converting-heic' | 'ready' | 'error'
  const [resolvedImageSrc, setResolvedImageSrc] = useState('');
  const [resolvedFileName, setResolvedFileName] = useState(fileName);
  const [stageReady, setStageReady] = useState(false);

  const stageRef = useRef(null);
  const managedBlobUrlRef = useRef(null);

  const revokeManagedPreviewUrl = useCallback(() => {
    if (managedBlobUrlRef.current) {
      try {
        URL.revokeObjectURL(managedBlobUrlRef.current);
      } catch {
        // ignore
      }
      managedBlobUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeManagedPreviewUrl();
    };
  }, [revokeManagedPreviewUrl]);

  useEffect(() => {
    if (!isOpen || !imageSrc) {
      setResolvedImageSrc('');
      setResolvedFileName(fileName);
      setPreviewStatus('loading');
      setStageReady(false);
      revokeManagedPreviewUrl();
      return undefined;
    }

    let cancelled = false;
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setCroppedAreaPixels(null);
    setIsExporting(false);
    setErrorMsg('');
    setPreviewStatus('loading');
    setResolvedImageSrc('');
    setResolvedFileName(fileName);

    preparePreviewImage(
      imageSrc,
      { fileName, fileType, fileSize },
      {
        onStatusChange: (status) => {
          if (!cancelled) setPreviewStatus(status);
        },
      }
    )
      .then(({ url, isManaged, resolvedFileName: nextName }) => {
        if (cancelled) {
          if (isManaged && url) {
            try {
              URL.revokeObjectURL(url);
            } catch {
              // ignore
            }
          }
          return;
        }
        revokeManagedPreviewUrl();
        if (isManaged) {
          managedBlobUrlRef.current = url;
        }
        if (nextName) {
          setResolvedFileName(nextName);
        }
        setResolvedImageSrc(url);
      })
      .catch((err) => {
        if (cancelled) return;
        setPreviewStatus('error');
        setErrorMsg(
          diagnoseImageLoadError({
            url: imageSrc,
            fileName,
            fileType,
            fileSize,
            error: err,
          })
        );
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, imageSrc, fileName, fileType, fileSize, revokeManagedPreviewUrl]);

  useEffect(() => {
    if (!isOpen) {
      setStageReady(false);
      return undefined;
    }

    const node = stageRef.current;
    if (!node) return undefined;

    let rafId = null;
    const syncStageSize = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageReady(true);
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          window.dispatchEvent(new Event('resize'));
        });
      }
    };

    syncStageSize();

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        if (rafId) cancelAnimationFrame(rafId);
      };
    }

    const observer = new ResizeObserver(() => {
      syncStageSize();
    });
    observer.observe(node);

    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isExporting) {
        event.stopPropagation();
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isExporting, onCancel]);

  const handleCropComplete = useCallback((_, areaPixels) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  const handleReset = () => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setErrorMsg('');
  };

  const handleRotateStep = (delta) => {
    setRotation((prev) => {
      let next = prev + delta;
      if (next > 180) next -= 360;
      if (next < -180) next += 360;
      return next;
    });
  };

  const handleMediaError = useCallback(() => {
    setPreviewStatus('error');
    setErrorMsg(
      diagnoseImageLoadError({
        url: resolvedImageSrc || imageSrc,
        fileName,
        fileType,
        fileSize,
      })
    );
  }, [resolvedImageSrc, imageSrc, fileName, fileType, fileSize]);

  const handleApplyCrop = async () => {
    const activeSrc = resolvedImageSrc || imageSrc;
    if (
      !activeSrc ||
      previewStatus !== 'ready' ||
      !croppedAreaPixels ||
      isExporting
    ) {
      return;
    }
    setIsExporting(true);
    setErrorMsg('');

    try {
      const result = await getCroppedImg(
        activeSrc,
        croppedAreaPixels,
        rotation,
        { fileName: resolvedFileName || fileName }
      );
      await onApply?.(result);
    } catch (err) {
      const msg =
        err?.message ||
        'Não foi possível aplicar o recorte. Tente selecionar o arquivo novamente.';
      setErrorMsg(msg);
      onError?.(msg);
    } finally {
      setIsExporting(false);
    }
  };

  if (!isOpen || !imageSrc) return null;

  return (
    <div
      onClick={() => !isExporting && onCancel?.()}
      className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-content-fade"
      role="dialog"
      aria-modal="true"
      aria-label="Enquadrar Foto de Perfil"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[calc(100vw-2rem)] sm:w-full max-w-lg min-w-0 max-h-[92dvh] overflow-y-auto bg-[#141417] border border-[#27272A] rounded-2xl shadow-2xl flex flex-col"
      >
        {/* Cabeçalho */}
        <div className="px-5 py-3.5 bg-[#141417] border-b border-[#27272A] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Crop className="w-4 h-4 text-[#A1A1AA] shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[#F4F4F5] truncate">
                Enquadrar Foto de Perfil (3:4)
              </h3>
              <p className="text-[11px] text-[#A1A1AA] truncate">
                Arraste para centralizar, dê zoom ou gire antes de aplicar
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => onCancel?.()}
            aria-label="Fechar editor de foto"
            className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Área do Cropper (sempre escura #09090B para contraste fotográfico nos 2 temas) */}
        <div
          ref={stageRef}
          className="theme-dark-preserve relative w-full h-[300px] sm:h-[360px] shrink-0 bg-[#09090B] border-b border-[#27272A] overflow-hidden touch-none select-none"
        >
          {stageReady && resolvedImageSrc && previewStatus !== 'error' && (
            <Cropper
              image={resolvedImageSrc}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={3 / 4}
              minZoom={1}
              maxZoom={3}
              zoomSpeed={0.15}
              showGrid={true}
              mediaProps={{ onError: handleMediaError }}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onRotationChange={setRotation}
              onCropComplete={handleCropComplete}
              onMediaLoaded={() => {
                setPreviewStatus('ready');
                setErrorMsg('');
              }}
            />
          )}

          {(previewStatus === 'loading' ||
            previewStatus === 'converting-heic') && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 px-4 text-center bg-[#09090B]/90 text-[#A1A1AA]">
              <Loader2 className="w-6 h-6 animate-spin text-[#FAFAFA]" />
              <span className="text-xs font-medium text-[#F4F4F5]">
                {previewStatus === 'converting-heic'
                  ? HEIC_CONVERSION_STATUS_MESSAGE
                  : 'Carregando prévia...'}
              </span>
            </div>
          )}

          {previewStatus === 'error' && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 px-5 sm:px-6 text-center bg-[#09090B]">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center justify-center text-red-400 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1 max-w-sm">
                <p className="text-xs font-semibold text-red-300">
                  Não foi possível carregar a imagem
                </p>
                <p className="text-xs text-[#F4F4F5] font-normal leading-relaxed break-words">
                  {errorMsg || diagnoseImageLoadError({ url: imageSrc, fileName, fileType, fileSize })}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Controles Monocromáticos */}
        <div className="p-4 sm:p-5 space-y-4 bg-[#141417]">
          {/* Zoom */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#A1A1AA]">Zoom</span>
              <span className="font-mono text-[11px] text-[#F4F4F5] tabular-nums">
                {zoom.toFixed(1)}x
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setZoom((z) => Math.max(1, Number((z - 0.1).toFixed(2))))
                }
                aria-label="Diminuir zoom"
                className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                aria-label="Controle de zoom"
                className="flex-1 accent-[#FAFAFA] cursor-pointer"
              />
              <button
                type="button"
                onClick={() =>
                  setZoom((z) => Math.min(3, Number((z + 0.1).toFixed(2))))
                }
                aria-label="Aumentar zoom"
                className="p-1.5 rounded-lg bg-[#09090B] border border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-500 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Rotação */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#A1A1AA]">Girar</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-[#F4F4F5] tabular-nums">
                  {rotation}°
                </span>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Resetar</span>
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleRotateStep(-90)}
                title="Girar -90°"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>-90°</span>
              </button>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={rotation}
                onChange={(e) => setRotation(Number(e.target.value))}
                aria-label="Ajuste fino de rotação"
                className="flex-1 accent-[#FAFAFA] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => handleRotateStep(90)}
                title="Girar +90°"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-[#27272A] hover:border-zinc-500 text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer shrink-0"
              >
                <RotateCw className="w-3.5 h-3.5 text-[#A1A1AA]" />
                <span>+90°</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="px-5 py-3.5 bg-[#141417] border-t border-[#27272A] flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => onCancel?.()}
            className="px-4 py-2 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] disabled:opacity-50 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={
              isExporting || previewStatus !== 'ready' || !croppedAreaPixels
            }
            onClick={handleApplyCrop}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-60 disabled:cursor-not-allowed text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Processando...</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Aplicar recorte</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
