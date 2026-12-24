import type { DigitLayer, PosterAssets, PosterConfig } from './types';
import { loadFx, type FxSprite } from './fxSprites';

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

/** Load with automatic retries; failures clear the cache so手动重试可以恢复. */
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
    cached.catch(() => cache.delete(key));
  }
  return cached;
}

interface DigitMeta {
  file: string;
  x: number;
  y: number;
}

interface PosterMeta {
  digits: DigitMeta[];
  wire?: DigitMeta;
}

/** Load the layered assets for one poster (bg + digit layers + wire). */
export async function loadPosterAssets(config: PosterConfig): Promise<PosterAssets> {
  if (config.effect === 'power' || config.effect === 'steam') {
    const [bg, fx] = await Promise.all([
      loadImageRetried(withBase(config.posterImage), 2),
      Promise.all((config.fx ?? []).map(async name => [name, await loadFx(name)] as const)),
    ]);
    return { bg, digits: [], fx: Object.fromEntries(fx) };
  }
  const metaUrl = withBase(`assets/posters/digits/${config.id}-meta.json`);
  const metaRes = await fetch(metaUrl);
  if (!metaRes.ok) throw new Error(`分层信息缺失: ${metaRes.status}`);
  const meta = (await metaRes.json()) as PosterMeta;

  const [bg, digitImgs, wireImg] = await Promise.all([
    loadImageRetried(withBase(config.bgImage), 2),
    Promise.all(meta.digits.map((d) => loadImageRetried(withBase(d.file), 2))),
    meta.wire ? loadImageRetried(withBase(meta.wire.file), 2) : Promise.resolve(undefined),
  ]);

  const digits: DigitLayer[] = digitImgs.map((img, i) => ({
    img,
    x: meta.digits[i].x,
    y: meta.digits[i].y,
  }));
  const wire = wireImg && meta.wire ? { img: wireImg, x: meta.wire.x, y: meta.wire.y } : undefined;
  const fx: Record<string, FxSprite> = {};
  for (const name of config.fx ?? []) {
    fx[name] = await loadFx(name);
  }
  return { bg, digits, wire, fx };
}

export function posterFullUrl(path: string): string {
  return withBase(path);
}
