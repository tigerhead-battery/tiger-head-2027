import type { AssetSet, ProductConfig } from '../../types';
import type { NumberSprites } from '../../types';
import type { NeonSet } from '../effects/NeonLights';
import type { GoldDigit } from '../effects/GoldenDigits';
import type { MarqueeSet } from '../effects/MarqueeDigits';
import type { CloudField } from '../effects/Clouds';
import type { SteamField } from '../effects/Steam';
import type { BeamMask } from '../effects/LightBeam';

/** Shared pre-built resources, created once per product config. */
export interface SceneResources {
  numbers: NumberSprites;
  neon?: NeonSet;
  marquee?: MarqueeSet;
  gold?: GoldDigit[];
  goldReflection?: { canvas: HTMLCanvasElement; pad: number };
  clouds?: CloudField;
  steam?: SteamField;
  beam?: BeamMask;
}

export interface SceneRenderArgs {
  ctx: CanvasRenderingContext2D;
  t: number;
  product: ProductConfig;
  assets: AssetSet;
  res: SceneResources;
}

export interface SceneModule {
  /** Build template-specific resources once. */
  prepare(product: ProductConfig, res: SceneResources): void;
  /** Deterministic frame render. */
  render(args: SceneRenderArgs): void;
  /** Best still-frame time for PNG export (default 4.8). */
  stillTime: number;
}
