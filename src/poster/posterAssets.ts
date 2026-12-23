import type { PosterAssets, PosterConfig } from './types';

const cache = new Map<string, Promise<HTMLImageElement>>();

function withBase(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.replace(/\/$/, '') + '/' + path.replace(/^\//, '');
}

function loadOnce(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`图片加载失败: ${src}`));
    img.src = src;
  });
}

/** Load with one automatic retry; failures clear the cache so手动重试可以恢复. */
export function loadImageRetried(src: string, retries = 1): Promise<HTMLImageElement> {
  const key = src;
  let cached = cache.get(key);
  if (!cached) {
    cached = (async () => {
      let lastErr: unknown;
      for (let i = 0; i <= retries; i++) {
        try {
          return await loadOnce(src);
        } catch (err) {
          lastErr = err;
          await new Promise((r) => setTimeout(r, 400 * (i + 1)));
        }
      }
      throw lastErr;
    })();
    cache.set(key, cached);
    // clear cache entry on failure so a later manual retry can recover
    cached.catch(() => cache.delete(key));
  }
  return cached;
}

export async function loadPosterAssets(config: PosterConfig): Promise<PosterAssets> {
  const poster = await loadImageRetried(withBase(config.posterImage), 2);
  return { poster };
}

export function posterFullUrl(path: string): string {
  return withBase(path);
}
