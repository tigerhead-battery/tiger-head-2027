/// <reference lib="webworker" />
import { GIFEncoder, quantize, applyPalette } from 'gifenc';

/**
 * GIF encoder worker.
 * Uses frame-difference encoding: pixels that barely changed since the
 * previous frame become transparent (disposal = keep), which massively
 * reduces file size for mostly-static greeting scenes.
 */

interface InitMsg {
  type: 'init';
  colors?: number;
  diffThreshold?: number;
}
interface FrameMsg {
  type: 'frame';
  buffer: ArrayBuffer;
  width: number;
  height: number;
  delay: number;
}
interface FinishMsg {
  type: 'finish';
}
interface ResetMsg {
  type: 'reset';
}
type InMsg = InitMsg | FrameMsg | FinishMsg | ResetMsg;

const MAX_COLORS = 192;
const DIFF_THRESHOLD = 10;

let gif: ReturnType<typeof GIFEncoder> | null = null;
let prev: Uint8ClampedArray | null = null;
let colors = MAX_COLORS;
let diffThreshold = DIFF_THRESHOLD;

function reset(): void {
  gif = null;
  prev = null;
}

/** Diff the current frame against the previous one (alpha 0 = unchanged). */
function diffFrame(data: Uint8ClampedArray): Uint8ClampedArray {
  if (!prev) return data;
  const out = new Uint8ClampedArray(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const dr = Math.abs(data[i] - prev[i]);
    const dg = Math.abs(data[i + 1] - prev[i + 1]);
    const db = Math.abs(data[i + 2] - prev[i + 2]);
    const m = dr > dg ? (dr > db ? dr : db) : dg > db ? dg : db;
    if (m > diffThreshold) {
      out[i] = data[i];
      out[i + 1] = data[i + 1];
      out[i + 2] = data[i + 2];
      out[i + 3] = 255;
    }
  }
  return out;
}

self.onmessage = (e: MessageEvent<InMsg>) => {
  const msg = e.data;
  const post = self as unknown as Worker;
  try {
    switch (msg.type) {
      case 'init': {
        gif = GIFEncoder();
        prev = null;
        colors = msg.colors ?? MAX_COLORS;
        diffThreshold = msg.diffThreshold ?? DIFF_THRESHOLD;
        post.postMessage({ type: 'ready' });
        break;
      }
      case 'frame': {
        if (!gif) gif = GIFEncoder();
        const data = new Uint8ClampedArray(msg.buffer);
        const out = diffFrame(data);
        const isFirst = prev === null;
        const palette = quantize(out, Math.min(colors, 255));
        const index = applyPalette(out, palette, 'rgb444');
        // reserve palette slot 0 for transparency
        const pal = [[0, 0, 0], ...palette.slice(0, 255)];
        const remapped = new Uint8Array(index.length);
        if (isFirst) {
          for (let i = 0; i < index.length; i++) remapped[i] = index[i] + 1;
        } else {
          for (let p = 0, i = 0; i < out.length; i += 4, p++) {
            remapped[p] = out[i + 3] === 0 ? 0 : index[p] + 1;
          }
        }
        gif.writeFrame(remapped, msg.width, msg.height, {
          palette: pal,
          delay: msg.delay,
          repeat: 0, // loop forever
          transparent: true,
          transparentIndex: 0,
          dispose: 1,
        });
        prev = data;
        post.postMessage({ type: 'ack' });
        break;
      }
      case 'finish': {
        if (!gif) throw new Error('no frames');
        gif.finish();
        const bytes = gif.bytes();
        const copy = bytes.slice(0);
        post.postMessage({ type: 'done', buffer: copy.buffer }, [copy.buffer]);
        reset();
        break;
      }
      case 'reset': {
        reset();
        break;
      }
    }
  } catch (err) {
    post.postMessage({
      type: 'error',
      message: err instanceof Error ? err.message : String(err),
    });
  }
};

export {};
