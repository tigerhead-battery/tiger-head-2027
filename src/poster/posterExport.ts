import type { PosterAssets, PosterConfig } from './types';
import { renderPosterFrame } from './PosterEngine';
import { frameTick, PLAYBACK_DURATION } from './posterTiming';
import { downloadBlob } from '../export/fileName';
import { posterFullUrl } from './posterAssets';

export interface ExportHandle {
  promise: Promise<Blob>;
  cancel: () => void;
}

function createCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  return { canvas, ctx };
}

function safeFileName(config: PosterConfig, kind: string, ext: string): string {
  const name = config.categoryName.replace(/[^a-zA-Z0-9]+/g, '');
  return `TigerHead_2027_${name}_${kind}.${ext}`;
}

/** GIF 960×540 / ~12fps, encoded in a Web Worker. */
export function exportPosterGIF(
  config: PosterConfig,
  assets: PosterAssets,
  onProgress?: (p: number) => void,
): ExportHandle {
  let cancelled = false;
  const worker = new Worker(new URL('../export/gif.worker.ts', import.meta.url), { type: 'module' });

  const cancel = (): void => {
    cancelled = true;
    try {
      worker.postMessage({ type: 'reset' });
    } catch {
      /* noop */
    }
    worker.terminate();
  };

  const promise = (async (): Promise<Blob> => {
    const width = 960;
    const height = 540;
    const fps = 12;
    const totalFrames = Math.round(PLAYBACK_DURATION * fps);
    // GIF timestamps have a 10 ms resolution.
    const tick = (i: number) => frameTick(i, totalFrames, 100);
    const { ctx } = createCanvas(width, height);

    const waitAck = (): Promise<void> =>
      new Promise((resolve, reject) => {
        const handler = (e: MessageEvent): void => {
          const d = e.data as { type: string; message?: string };
          if (d.type === 'ack') {
            worker.removeEventListener('message', handler);
            resolve();
          } else if (d.type === 'error') {
            worker.removeEventListener('message', handler);
            reject(new Error(d.message));
          }
        };
        worker.addEventListener('message', handler);
      });

    worker.postMessage({ type: 'init' });

    for (let i = 0; i < totalFrames; i++) {
      if (cancelled) throw new Error('cancelled');
      const t = tick(i) / 100;
      const delay = (tick(i + 1) - tick(i)) * 10;
      ctx.save();
      ctx.scale(width / 1920, height / 1080);
      renderPosterFrame(ctx, t, config, assets);
      ctx.restore();
      const imageData = ctx.getImageData(0, 0, width, height);
      const buffer = imageData.data.buffer;
      const ack = waitAck();
      worker.postMessage({ type: 'frame', buffer, width, height, delay }, [buffer]);
      await ack;
      onProgress?.((i + 1) / (totalFrames + 1));
      await new Promise((r) => setTimeout(r, 0));
    }

    if (cancelled) throw new Error('cancelled');
    const blobPromise = new Promise<Blob>((resolve, reject) => {
      const handler = (e: MessageEvent): void => {
        const d = e.data as { type: string; buffer?: ArrayBuffer; message?: string };
        if (d.type === 'done' && d.buffer) {
          worker.removeEventListener('message', handler);
          resolve(new Blob([d.buffer], { type: 'image/gif' }));
        } else if (d.type === 'error') {
          worker.removeEventListener('message', handler);
          reject(new Error(d.message));
        }
      };
      worker.addEventListener('message', handler);
    });
    worker.postMessage({ type: 'finish' });
    const blob = await blobPromise;
    onProgress?.(1);
    worker.terminate();
    return blob;
  })();

  return { promise, cancel };
}

/** MP4 1920×1080 / 30fps / H.264 via WebCodecs + mp4-muxer. */
export function exportPosterMP4(
  config: PosterConfig,
  assets: PosterAssets,
  onProgress?: (p: number) => void,
): ExportHandle {
  let cancelled = false;
  let encoder: VideoEncoder | null = null;

  const cancel = (): void => {
    cancelled = true;
    try {
      encoder?.close();
    } catch {
      /* noop */
    }
  };

  const promise = (async (): Promise<Blob> => {
    const width = 1920;
    const height = 1080;
    const fps = 30;
    const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
    const totalFrames = Math.round(PLAYBACK_DURATION * fps);
    const { canvas, ctx } = createCanvas(width, height);

    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: { codec: 'avc', width, height },
      fastStart: 'in-memory',
    });
    const encodeError = { err: null as Error | null };
    encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (e) => {
        encodeError.err = e;
      },
    });
    encoder.configure({
      codec: 'avc1.640032',
      width,
      height,
      bitrate: 10_000_000,
      framerate: fps,
    });

    const tick = (i: number) => frameTick(i, totalFrames, 1_000_000);
    for (let i = 0; i < totalFrames; i++) {
      if (cancelled) throw new Error('cancelled');
      if (encodeError.err) throw encodeError.err;
      renderPosterFrame(ctx, i / fps, config, assets);
      const timestamp = tick(i);
      const frame = new VideoFrame(canvas, { timestamp, duration: tick(i + 1) - timestamp });
      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();
      if (encoder.encodeQueueSize > 8) {
        await new Promise((r) => setTimeout(r, 5));
      }
      onProgress?.(((i + 1) / totalFrames) * 0.96);
      if (i % 8 === 0) await new Promise((r) => setTimeout(r, 0));
    }

    if (cancelled) throw new Error('cancelled');
    await encoder.flush();
    if (encodeError.err) throw encodeError.err;
    muxer.finalize();
    encoder.close();
    const { buffer } = muxer.target as InstanceType<typeof ArrayBufferTarget>;
    onProgress?.(1);
    return new Blob([buffer], { type: 'video/mp4' });
  })();

  return { promise, cancel };
}

/** Download the full-resolution reviewed poster as the static cover. */
export async function downloadPosterCover(config: PosterConfig): Promise<void> {
  const res = await fetch(posterFullUrl(config.fullImage));
  if (!res.ok) throw new Error(`封面下载失败: ${res.status}`);
  const blob = await res.blob();
  downloadBlob(blob, safeFileName(config, 'Poster', 'png'));
}

export function gifFileName(config: PosterConfig): string {
  return safeFileName(config, '540', 'gif');
}

export function mp4FileName(config: PosterConfig): string {
  return safeFileName(config, '1080', 'mp4');
}
