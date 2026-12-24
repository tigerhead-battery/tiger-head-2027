/** Real-video sprite-sheet FX layers (Mixkit processed derivatives). */

export interface FxMeta {
  file: string;
  tileW: number;
  tileH: number;
  cols: number;
  rows: number;
  frameCount: number;
  fps: number;
}

export interface FxSprite {
  img: HTMLImageElement;
  meta: FxMeta;
  /** per-frame luminance cache (grayscale), built lazily */
  lumaCanvas?: HTMLCanvasElement;
}

const cache = new Map<string, Promise<FxSprite>>();

function withBase(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.replace(/\/$/, '') + '/' + path.replace(/^\//, '');
}

export function loadFx(name: string): Promise<FxSprite> {
  let cached = cache.get(name);
  if (!cached) {
    cached = (async () => {
      const metaRes = await fetch(withBase(`assets/fx/${name}.json`));
      if (!metaRes.ok) throw new Error(`FX meta missing: ${name}`);
      const meta = (await metaRes.json()) as FxMeta;
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => reject(new Error(`FX image missing: ${name}`));
        im.src = withBase(meta.file);
      });
      return { img, meta };
    })();
    cache.set(name, cached);
    cached.catch(() => cache.delete(name));
  }
  return cached;
}

/** Draw frame k of the sheet at the given placement. */
export function drawFxFrame(
  ctx: CanvasRenderingContext2D,
  fx: FxSprite,
  frameIndex: number,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 1,
  blend: GlobalCompositeOperation = 'lighter',
): void {
  if (alpha <= 0.01) return;
  const k = ((frameIndex % fx.meta.frameCount) + fx.meta.frameCount) % fx.meta.frameCount;
  const sx = (k % fx.meta.cols) * fx.meta.tileW;
  const sy = Math.floor(k / fx.meta.cols) * fx.meta.tileH;
  ctx.save();
  ctx.globalCompositeOperation = blend;
  ctx.globalAlpha = alpha;
  ctx.drawImage(fx.img, sx, sy, fx.meta.tileW, fx.meta.tileH, x, y, w, h);
  ctx.restore();
}

/** Draw a looping FX clip: frame advances by t*fps, with alpha envelope. */
export function drawFxLoop(
  ctx: CanvasRenderingContext2D,
  fx: FxSprite,
  t: number,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 1,
  blend: GlobalCompositeOperation = 'lighter',
): void {
  drawFxFrame(ctx, fx, Math.floor(t * fx.meta.fps), x, y, w, h, alpha, blend);
}

/** Draw a one-shot FX clip starting at t0 (clamped at last frame). */
export function drawFxOnce(
  ctx: CanvasRenderingContext2D,
  fx: FxSprite,
  t: number,
  t0: number,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 1,
  blend: GlobalCompositeOperation = 'lighter',
): void {
  if (t < t0) return;
  const frame = Math.min(fx.meta.frameCount - 1, Math.floor((t - t0) * fx.meta.fps));
  drawFxFrame(ctx, fx, frame, x, y, w, h, alpha, blend);
}

/** Luminance map of a given tile of the sheet (cached per sprite). */
export function fxLumaCanvas(fx: FxSprite, tileIndex: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = fx.meta.tileW;
  c.height = fx.meta.tileH;
  const ctx = c.getContext('2d')!;
  const k = ((tileIndex % fx.meta.frameCount) + fx.meta.frameCount) % fx.meta.frameCount;
  const sx = (k % fx.meta.cols) * fx.meta.tileW;
  const sy = Math.floor(k / fx.meta.cols) * fx.meta.tileH;
  ctx.drawImage(fx.img, sx, sy, fx.meta.tileW, fx.meta.tileH, 0, 0, fx.meta.tileW, fx.meta.tileH);
  return c;
}
