import type { AssetSet, ProductConfig } from '../types';

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadImage(src: string): Promise<HTMLImageElement> {
  let cached = imageCache.get(src);
  if (!cached) {
    cached = new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
      img.src = src;
    });
    imageCache.set(src, cached);
  }
  return cached;
}

function withBase(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.replace(/\/$/, '') + '/' + path.replace(/^\//, '');
}

/** Ensure the card font is ready so canvas text is deterministic. */
export async function ensureFonts(): Promise<void> {
  try {
    await Promise.race([
      (async () => {
        await document.fonts.load('900 120px Nunito');
        await document.fonts.load('800 60px Nunito');
        await document.fonts.ready;
      })(),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    /* fall back to system fonts */
  }
}

const DEFAULT_MASCOT = 'assets/mascot/tiger-new-year.png';

export async function loadAssets(product: ProductConfig): Promise<AssetSet> {
  const [logo, mascot, prod, prop] = await Promise.all([
    loadImage(withBase('assets/brand/logo-strip.png')),
    loadImage(withBase(product.mascotImage ?? DEFAULT_MASCOT)),
    loadImage(withBase(product.productImage)),
    product.propImage ? loadImage(withBase(product.propImage)) : Promise.resolve(undefined),
  ]);
  return { logo, mascot, product: prod, prop };
}

export function preloadAssets(products: ProductConfig[]): void {
  for (const p of products) {
    loadImage(withBase(p.productImage)).catch(() => undefined);
    loadImage(withBase(p.mascotImage ?? DEFAULT_MASCOT)).catch(() => undefined);
    if (p.propImage) loadImage(withBase(p.propImage)).catch(() => undefined);
  }
  loadImage(withBase('assets/brand/logo-strip.png')).catch(() => undefined);
}
