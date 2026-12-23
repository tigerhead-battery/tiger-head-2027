import type { AssetSet, ProductConfig, TemplateId } from '../types';
import type { SceneModule, SceneResources } from './scenes/types';
import { PowerScene } from './scenes/PowerScene';
import { FanScene } from './scenes/FanScene';
import { LightScene } from './scenes/LightScene';
import { FufuScene } from './scenes/FufuScene';
import { buildNumberSprites } from './numbers';
import { DESIGN_W, DESIGN_H } from './layers';
import { DURATION } from './Timeline';

const SCENES: Record<TemplateId, SceneModule> = {
  power: PowerScene,
  fan: FanScene,
  light: LightScene,
  fufu: FufuScene,
};

export { DESIGN_W, DESIGN_H, DURATION };

export function getScene(template: TemplateId): SceneModule {
  return SCENES[template];
}

export function stillTimeFor(product: ProductConfig): number {
  return SCENES[product.template].stillTime ?? 4.8;
}

const resourceCache = new Map<string, SceneResources>();

/** Build (or reuse) all template resources for a product config. */
export function prepareResources(product: ProductConfig): SceneResources {
  const key = `${product.id}@${product.numbers.x},${product.numbers.y},${product.numbers.width},${product.numbers.height}`;
  let res = resourceCache.get(key);
  if (!res) {
    res = { numbers: buildNumberSprites(product.numbers) };
    getScene(product.template).prepare(product, res);
    resourceCache.set(key, res);
  }
  return res;
}

/**
 * Deterministic frame render — the single code path shared by
 * the live preview, PNG export, GIF export and MP4 export.
 */
export function renderFrame(
  ctx: CanvasRenderingContext2D,
  t: number,
  product: ProductConfig,
  assets: AssetSet,
): void {
  const res = prepareResources(product);
  ctx.save();
  ctx.clearRect(0, 0, DESIGN_W, DESIGN_H);
  getScene(product.template).render({ ctx, t, product, assets, res });
  ctx.restore();
}

/** Render a still frame into a fresh canvas at the given pixel size. */
export function renderStill(
  size: number,
  t: number,
  product: ProductConfig,
  assets: AssetSet,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.scale(size / DESIGN_W, size / DESIGN_H);
  renderFrame(ctx, t, product, assets);
  return c;
}

export function createRenderCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(width / DESIGN_W, height / DESIGN_H);
  return { canvas, ctx };
}
