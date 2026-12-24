import type { Point, Rect, WireConfig } from '../types';
import type { FxSprite } from './fxSprites';

/** Design canvas for the poster system (16:9). */
export const POSTER_W = 1920;
export const POSTER_H = 1080;

export type PosterId =
  | 'dry-batteries'
  | 'automotive-batteries'
  | 'portable-power-stations'
  | 'clip-lights'
  | 'fans'
  | 'fufu-makers';

export type PosterEffectKind = 'power' | 'beam' | 'cloud' | 'steam';

export interface PosterWire extends WireConfig {
  joint: Point;
  cp3: Point;
  cp4: Point;
}

export interface PosterConfig {
  id: PosterId;
  categoryName: string;
  categoryNameZh: string;
  /** runtime poster (1920w webp) — full original, used for the cover download */
  posterImage: string;
  /** full-res poster used for the PNG cover download */
  fullImage: string;
  /** clean background without the main 2027 (layered composite base) */
  bgImage: string;
  effect: PosterEffectKind;
  /** golden energy line along the existing wire (power scenes) */
  wire?: PosterWire;
  /** digit brightening regions are now the digit layers themselves */
  digits?: Rect[];
  /** floor reflection region that responds to light changes */
  reflection?: Rect;
  /** beam definition for the clip light */
  beam?: { source: Point; direction: number; angle: number; length: number };
  /** cloud 2027 region (fan) — drifting edge wisps, shape must stay readable */
  cloudRegion?: Rect;
  /** steam 2027 region (fufu) — rising heat wisps inside the strokes */
  steamRegion?: Rect;
  /** bowl steam source (fufu) */
  steamSource?: Point;
  /** sky areas allowed for gentle fireworks */
  skyRegions: Rect[];
  /** fan outlet point (fan scene) */
  fanOutlet?: Point;
  /** wind streak region (fan scene) */
  windRegion?: Rect;
  /** real-video FX sprite sheets used by this poster */
  fx?: string[];
  /** playback mode: prerendered file or realtime engine */
  renderingMode?: 'prerendered' | 'realtime';
  /** prerendered video file (prerendered mode) */
  previewVideo?: string;
  /** prerendered GIF file (prerendered mode) */
  downloadGifFile?: string;
}

export interface DigitLayer {
  img: HTMLImageElement;
  x: number;
  y: number;
}

export interface PosterAssets {
  bg: HTMLImageElement;
  digits: DigitLayer[];
  wire?: DigitLayer;
  fx: Record<string, FxSprite>;
}
