import React, { useEffect, useRef, useState } from 'react';
import { ImageOff, User } from 'lucide-react';

/**
 * Imagem com skeleton, fade-in anti-slicing e carregamento sob demanda
 * (IntersectionObserver). Nunca exibe o texto alt cru em caso de erro.
 */
export default function SmartImage({
  src,
  alt = '',
  className = 'w-full h-full object-cover',
  wrapperClassName = 'w-full h-full',
  lazy = true,
  priority = false,
  rootMargin = '250px',
  fallback = null,
  fallbackIcon = 'image',
  fallbackAriaLabel = 'Imagem indisponível',
  onLoad,
  onError,
  style,
  ...rest
}) {
  const wrapperRef = useRef(null);
  const imgRef = useRef(null);
  const [inView, setInView] = useState(!lazy || priority);
  const [loadedSrc, setLoadedSrc] = useState(null);
  const [failedSrc, setFailedSrc] = useState(null);

  useEffect(() => {
    if (inView) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    const node = wrapperRef.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold: 0.01 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [inView, rootMargin]);

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (priority) {
      img.fetchPriority = 'high';
    }
    if (img.complete) {
      if (img.naturalWidth > 0) {
        setLoadedSrc(src);
      } else if (src) {
        setFailedSrc(src);
      }
    }
  }, [src, inView, priority]);

  const isLoaded = Boolean(src) && loadedSrc === src;
  const hasError = !src || failedSrc === src;
  const FallbackIcon = fallbackIcon === 'user' ? User : ImageOff;

  return (
    <div
      ref={wrapperRef}
      data-smart-image="true"
      className={`relative overflow-hidden ${wrapperClassName}`}
    >
      {!isLoaded && !hasError && (
        <div
          aria-hidden="true"
          data-smart-image-skeleton="true"
          className="absolute inset-0"
        >
          <div className="absolute inset-0 skeleton-shimmer" />
        </div>
      )}

      {inView && src && !hasError && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className={`${className} transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          }`}
          style={style}
          onLoad={(e) => {
            setLoadedSrc(src);
            onLoad?.(e);
          }}
          onError={(e) => {
            setFailedSrc(src);
            onError?.(e);
          }}
          {...rest}
        />
      )}

      {hasError &&
        (fallback ? (
          <div className="absolute inset-0">{fallback}</div>
        ) : (
          <div
            role="img"
            aria-label={alt || fallbackAriaLabel}
            data-smart-image-fallback="true"
            className="absolute inset-0 flex items-center justify-center bg-[#141417] text-zinc-500"
          >
            <FallbackIcon className="w-1/3 h-1/3 max-w-8 max-h-8" />
          </div>
        ))}
    </div>
  );
}
