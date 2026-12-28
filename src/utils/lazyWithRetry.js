import { lazy } from 'react';

const RETRY_STORAGE_PREFIX = 'pose_lazy_chunk_retry:';

/**
 * Detects transient dynamic import / stale chunk errors that commonly occur
 * right after a new deploy when a client holds an older index.html manifest.
 */
export function isChunkLoadError(error) {
  if (!error) return false;
  const name = String(error?.name || '');
  const message = String(error?.message || error || '').toLowerCase();

  return (
    name === 'ChunkLoadError' ||
    message.includes('failed to fetch dynamically imported module') ||
    message.includes('importing a module script failed') ||
    message.includes('error loading dynamically imported module') ||
    message.includes('unable to preload css') ||
    message.includes('loading chunk') ||
    message.includes('dynamically imported module')
  );
}

function getStorageKey(chunkKey) {
  return `${RETRY_STORAGE_PREFIX}${chunkKey}`;
}

function hasReloadedChunk(chunkKey) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    return window.sessionStorage.getItem(getStorageKey(chunkKey)) === '1';
  } catch {
    return false;
  }
}

function markChunkReloaded(chunkKey) {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(getStorageKey(chunkKey), '1');
    }
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions)
  }
}

function clearChunkReloaded(chunkKey) {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(getStorageKey(chunkKey));
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Wraps React.lazy() with a guarded single retry + single page reload fallback.
 * - First attempts one immediate in-memory retry for brief network blips.
 * - If it still fails with a chunk/dynamic-import error and hasn't reloaded yet
 *   in this session for this chunk, reloads the page once to fetch fresh index.html.
 * - If it still fails after reloading, rethrows to the ErrorBoundary (no infinite loop).
 */
export function lazyWithRetry(importer, chunkKey = 'route') {
  return lazy(async () => {
    try {
      const mod = await importer();
      clearChunkReloaded(chunkKey);
      return mod;
    } catch (firstError) {
      if (!isChunkLoadError(firstError)) {
        throw firstError;
      }

      // 1. One immediate in-memory retry for transient network hiccups
      try {
        const mod = await importer();
        clearChunkReloaded(chunkKey);
        return mod;
      } catch (retryError) {
        if (!isChunkLoadError(retryError)) {
          throw retryError;
        }

        // 2. Guarded single full-page reload to pick up fresh post-deploy chunks
        if (typeof window !== 'undefined' && !hasReloadedChunk(chunkKey)) {
          markChunkReloaded(chunkKey);
          window.location.reload();
          // Keep Suspense fallback visible while browser reloads
          return new Promise(() => {});
        }

        // Already reloaded once for this chunk; clear flag and surface to ErrorBoundary
        clearChunkReloaded(chunkKey);
        throw retryError;
      }
    }
  });
}

export default lazyWithRetry;
