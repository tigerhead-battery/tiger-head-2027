import type { AssetSet, ProductConfig } from '../types';
import { renderFrame, createRenderCanvas, DURATION } from '../renderer/RenderEngine';
import { greetingFileName, downloadBlob } from './fileName';

export interface GifOptions {
  size: number; // 720 standard, 540 lite
  fps: number; // 15 standard, 10 lite
  onProgress?: (p: number) => void;
}

export interface ExportHandle {
  promise: Promise<Blob>;
  cancel: () => void;
}

export const GIF_STANDARD: GifOptions = { size: 720, fps: 15 };
export const GIF_LITE: GifOptions = { size: 540, fps: 10 };

/**
 * Render the live scene frame-by-frame and encode a real GIF in a Web Worker.
 * Uses backpressure (one frame in flight) to bound memory usage.
 */
export function exportGIF(
  product: ProductConfig,
  assets: AssetSet,
  options: GifOptions,
): ExportHandle {
  let cancelled = false;
  const worker = new Worker(new URL('./gif.worker.ts', import.meta.url), { type: 'module' });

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
    const { size, fps, onProgress } = options;
    const totalFrames = Math.round(DURATION * fps);
    const delay = Math.round(1000 / fps);
    const { canvas, ctx } = createRenderCanvas(size, size);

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
      const t = i / fps;
      renderFrame(ctx, t, product, assets);
      const imageData = ctx.getImageData(0, 0, size, size);
      const buffer = imageData.data.buffer;
      const ack = waitAck();
      worker.postMessage(
        { type: 'frame', buffer, width: size, height: size, delay },
        [buffer],
      );
      await ack;
      onProgress?.((i + 1) / (totalFrames + 1));
      // yield to keep the main thread responsive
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

export async function exportGIFAndDownload(
  product: ProductConfig,
  assets: AssetSet,
  options: GifOptions,
): Promise<void> {
  const kind = options.size >= 720 ? '720' : '540';
  const handle = exportGIF(product, assets, options);
  const blob = await handle.promise;
  downloadBlob(blob, greetingFileName(product, kind, 'gif'));
}
