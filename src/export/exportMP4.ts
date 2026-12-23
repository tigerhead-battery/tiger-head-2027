import type { AssetSet, ProductConfig } from '../types';
import { renderFrame, createRenderCanvas, DURATION } from '../renderer/RenderEngine';
import { greetingFileName, downloadBlob } from './fileName';

export interface Mp4Options {
  size: number; // 1080
  fps: number; // 30
  onProgress?: (p: number) => void;
}

export interface Mp4Support {
  supported: boolean;
  reason?: string;
}

/** Check whether this browser can encode H.264 MP4 via WebCodecs. */
export async function checkMp4Support(size = 1080, fps = 30): Promise<Mp4Support> {
  if (typeof VideoEncoder === 'undefined') {
    return { supported: false, reason: 'WebCodecs VideoEncoder unavailable' };
  }
  try {
    const support = await VideoEncoder.isConfigSupported({
      codec: 'avc1.640032',
      width: size,
      height: size,
      bitrate: 9_000_000,
      framerate: fps,
    });
    if (!support.supported) {
      return { supported: false, reason: 'H.264 config not supported' };
    }
    return { supported: true };
  } catch (err) {
    return { supported: false, reason: err instanceof Error ? err.message : String(err) };
  }
}

export interface ExportHandle {
  promise: Promise<Blob>;
  cancel: () => void;
}

/**
 * Encode the live scene to a real MP4 (H.264 in MP4 container)
 * using WebCodecs + mp4-muxer. Deterministic frame times.
 */
export function exportMP4(
  product: ProductConfig,
  assets: AssetSet,
  options: Mp4Options,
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
    const { size, fps, onProgress } = options;
    const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
    const totalFrames = Math.round(DURATION * fps);
    const { canvas, ctx } = createRenderCanvas(size, size);

    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: { codec: 'avc', width: size, height: size },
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
      width: size,
      height: size,
      bitrate: 9_000_000,
      framerate: fps,
    });

    const frameDuration = Math.round(1_000_000 / fps);
    for (let i = 0; i < totalFrames; i++) {
      if (cancelled) throw new Error('cancelled');
      if (encodeError.err) throw encodeError.err;
      const t = i / fps;
      renderFrame(ctx, t, product, assets);
      const frame = new VideoFrame(canvas, {
        timestamp: i * frameDuration,
        duration: frameDuration,
      });
      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();
      // apply backpressure so the encoder queue stays small
      if (encoder.encodeQueueSize > 8) {
        await new Promise((r) => setTimeout(r, 5));
      }
      onProgress?.(((i + 1) / totalFrames) * 0.96);
      if (i % 6 === 0) await new Promise((r) => setTimeout(r, 0));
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

export async function exportMP4AndDownload(
  product: ProductConfig,
  assets: AssetSet,
  options: Mp4Options,
): Promise<void> {
  const handle = exportMP4(product, assets, options);
  const blob = await handle.promise;
  downloadBlob(blob, greetingFileName(product, '1080', 'mp4'));
}
