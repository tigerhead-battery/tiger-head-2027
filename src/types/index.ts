/** Core shared types for the Tiger Head 2027 greeting card engine. */

export type CategoryId =
  | 'dry-batteries'
  | 'automotive-batteries'
  | 'portable-power-stations'
  | 'fans'
  | 'clip-lights'
  | 'fufu-makers';

export type TemplateId = 'power' | 'fan' | 'light' | 'fufu';

export type SceneId = 'garden' | 'garage' | 'campsite' | 'meadow' | 'cabin' | 'kitchen';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Placement {
  x: number;
  y: number;
  width: number;
  maxHeight?: number;
}

/** Cubic bezier wire from product to the 2027 lamp installation. */
export interface WireConfig {
  from: Point;
  cp1: Point;
  cp2: Point;
  to: Point;
}

export interface FanEffectConfig {
  /** Air outlet point on the product (design coords). */
  outlet: Point;
  /** Outflow direction in radians (0 = +x to the right). */
  direction: number;
  /** Half spread of the cone in radians. */
  spread: number;
}

export interface LightEffectConfig {
  /** Real LED position on the product (design coords). */
  source: Point;
  /** Beam center direction in radians. */
  direction: number;
  /** Full beam angle in radians. */
  beamAngle: number;
  /** Beam reach in px. */
  beamLength: number;
  color: string;
  intensity: number;
}

export interface SteamEffectConfig {
  /** Steam emitter center on the plate (design coords). */
  origin: Point;
  /** Emitter width in px. */
  width: number;
}

export interface EffectOptions {
  color: string;
  intensity: number;
  /** Animation loop duration in seconds (default 6). */
  duration: number;
}

export interface ProductConfig {
  id: string;
  category: CategoryId;
  /** English display name (used on card / filenames). */
  name: string;
  nameZh: string;
  /** Real model string when officially known; may be empty. */
  model: string;
  template: TemplateId;
  scene: SceneId;
  productImage: string;
  /** optional per-product mascot variant (falls back to the shared mascot) */
  mascotImage?: string;
  /** optional scene prop image (e.g. the fufu bowl) */
  propImage?: string;
  placement: Placement;
  /** draw the red gala platform under the product (default true) */
  platform?: boolean;
  /** hide the standalone product image (e.g. the mascot already holds it) */
  hideProduct?: boolean;
  mascot: { x: number; y: number; width: number };
  /** Bounding box of the 2027 numeral group (design coords). */
  numbers: Rect;
  /** Effect start point on/near the product. */
  effectOrigin: Point;
  /** Effect arrival point near the numerals. */
  effectTarget: Point;
  wire?: WireConfig;
  fan?: FanEffectConfig;
  light?: LightEffectConfig;
  steam?: SteamEffectConfig;
  effectOptions: EffectOptions;
  enabled: boolean;
}

export interface CategoryMeta {
  id: CategoryId;
  nameEn: string;
  nameZh: string;
  icon: string; // icon key rendered by CategoryIcon
}

/** Assets shared by every scene. */
export interface AssetSet {
  logo: HTMLImageElement;
  mascot: HTMLImageElement;
  product: HTMLImageElement;
  prop?: HTMLImageElement;
}

/** One digit of the "2027" group with its own canvas and placement. */
export interface DigitSprite {
  char: string;
  /** destination rect inside the design canvas */
  rect: Rect;
  /** tightly-cropped RGBA canvas of the digit glyphs */
  canvas: HTMLCanvasElement;
}

export interface NumberSprites {
  digits: DigitSprite[];
  /** union rect of all digits */
  bounds: Rect;
  /** sample points along digit strokes (design coords), for steam/light targeting */
  samples: Point[];
}
