export const CHUNK_RELOAD_KEY = 'lazim_chunk_reload_at';
export const DEFAULT_COOLDOWN_MS = 30_000;

const CHUNK_ERROR_PATTERNS = [
  /ChunkLoadError/i,
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /error loading dynamically imported module/i,
  /Loading chunk [\w-]+ failed/i,
  /Loading CSS chunk [\w-]+ failed/i,
];

/**
 * Returns true when an error comes from a stale/missing hashed bundle chunk
 * (typically after a new deployment while an older tab is still open).
 */
export function isChunkLoadError(error) {
  if (!error) return false;
  const text = typeof error === 'string'
    ? error
    : `${error?.name || ''} ${error?.message || ''}`.trim();
  if (!text) return false;
  return CHUNK_ERROR_PATTERNS.some((re) => re.test(text));
}

export function buildCacheBustedUrl(href, stamp = Date.now()) {
  try {
    const url = new URL(href);
    url.searchParams.set('_v', String(stamp));
    return url.toString();
  } catch {
    return href;
  }
}

/**
 * Reloads the page at most once per cooldown window to recover from stale chunks
 * without risking an infinite reload loop when offline or truly broken.
 * Uses a cache-busting query param via location.replace() so CDN/HTTP caches
 * (such as GitHub Pages' 10-minute index.html cache) return the fresh manifest.
 */
export function attemptChunkReload({
  storage,
  location,
  now = Date.now(),
  cooldownMs = DEFAULT_COOLDOWN_MS,
} = {}) {
  const targetStorage = storage ?? (typeof window !== 'undefined' ? window.sessionStorage : null);
  const targetLocation = location ?? (typeof window !== 'undefined' ? window.location : null);
  if (!targetLocation) return false;
  const canReplace = Boolean(targetLocation.href && typeof targetLocation.replace === 'function');
  const canReload = typeof targetLocation.reload === 'function';
  if (!canReplace && !canReload) return false;

  try {
    const last = Number(targetStorage?.getItem?.(CHUNK_RELOAD_KEY) || 0);
    if (last > 0 && now - last < cooldownMs) return false;
    targetStorage?.setItem?.(CHUNK_RELOAD_KEY, String(now));
  } catch {
    // Storage may be unavailable in restricted browsing modes; still avoid blocking reload.
  }

  if (canReplace) {
    targetLocation.replace(buildCacheBustedUrl(targetLocation.href, now));
  } else {
    targetLocation.reload();
  }
  return true;
}

/**
 * Wraps a dynamic import factory so stale-chunk failures trigger a guarded
 * single reload instead of crashing into the error boundary.
 */
export function withChunkRetry(importer, opts) {
  return () =>
    Promise.resolve()
      .then(importer)
      .catch((err) => {
        if (isChunkLoadError(err) && attemptChunkReload(opts)) {
          // Keep Suspense pending while the browser reloads the fresh bundle.
          return new Promise(() => {});
        }
        throw err;
      });
}

/**
 * Hooks Vite's preload error and unhandled dynamic-import rejections globally.
 */
export function installChunkRecoveryListeners(win = typeof window !== 'undefined' ? window : null) {
  if (!win || typeof win.addEventListener !== 'function') return () => {};

  const onPreloadError = (ev) => {
    ev?.preventDefault?.();
    attemptChunkReload({ storage: win.sessionStorage, location: win.location });
  };

  const onUnhandledRejection = (ev) => {
    if (!isChunkLoadError(ev?.reason)) return;
    ev?.preventDefault?.();
    attemptChunkReload({ storage: win.sessionStorage, location: win.location });
  };

  win.addEventListener('vite:preloadError', onPreloadError);
  win.addEventListener('unhandledrejection', onUnhandledRejection);

  return () => {
    win.removeEventListener?.('vite:preloadError', onPreloadError);
    win.removeEventListener?.('unhandledrejection', onUnhandledRejection);
  };
}
