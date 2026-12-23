import type { AssetSet, ProductConfig } from '../types';
import { renderStill, stillTimeFor } from '../renderer/RenderEngine';
import { greetingFileName, downloadBlob } from './fileName';

/** Export a high-resolution PNG of the fully-formed greeting frame. */
export async function exportPNG(
  product: ProductConfig,
  assets: AssetSet,
  size: 1080 | 2160 = 1080,
): Promise<void> {
  const t = stillTimeFor(product);
  const canvas = renderStill(size, t, product, assets);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  );
  if (!blob) throw new Error('PNG encoding failed');
  downloadBlob(blob, greetingFileName(product, size >= 2160 ? 'HD' : '1080', 'png'));
}
