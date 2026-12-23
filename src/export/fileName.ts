import type { ProductConfig } from '../types';

/** TigerHead_2027_<Model>_<Kind>.<ext> with filesystem-safe characters. */
export function greetingFileName(product: ProductConfig, kind: string, ext: string): string {
  const raw = product.model || product.name;
  const safe = raw
    .replace(/[^a-zA-Z0-9\-]+/g, '')
    .replace(/^-+|-+$/g, '') || 'Greeting';
  return `TigerHead_2027_${safe}_${kind}.${ext}`;
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
