import { hashSeed, mulberry32 } from '../utils/prng';
import { seg } from '../renderer/Timeline';

const smooth = (u: number) => u * u * (3 - 2 * u);

// Sample only the lit cloud crests, excluding the silhouettes of the digits.
// The source is the poster's own 1920px artwork; no new network requests.
function crest(bg: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const tile = document.createElement('canvas');
  tile.width = w;
  tile.height = h;
  const ctx = tile.getContext('2d')!;
  ctx.drawImage(bg, x, y, w, h, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const index = (j * w + i) * 4;
      const r = Math.hypot((i / w - 0.5) * 2, (j / h - 0.5) * 2);
      const light = Math.min(pixels.data[index], pixels.data[index + 2]);
      const edge = 1 - smooth(seg(r, 0.59, 1));
      pixels.data[index + 3] = 255 * edge * smooth(seg(light, 92, 199));
      // Feather the cool fringe against white crests in overlapping layers.
      const lift = Math.max(0, 204 - light);
      pixels.data[index] += lift * 0.75;
      pixels.data[index + 1] += lift * 0.51;
      pixels.data[index + 2] += lift * 0.28;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return tile;
}

function cloudBank(bg: HTMLImageElement) {
  const tiles = [
    crest(bg, 867, 165, 252, 163),
    crest(bg, 1110, 161, 273, 172),
    crest(bg, 1372, 169, 238, 150),
    crest(bg, 1595, 186, 299, 157),
    crest(bg, 954, 409, 166, 148),
    crest(bg, 823, 411, 186, 148),
  ];
  const rand = mulberry32(hashSeed('fan', 'rolling-clouds'));
  // Separate velocities keep the lower lobes rolling under the faster centre.
  return Array.from({ length: 40 }, (_, i) => {
    const row = Math.floor(i / 8);
    const x = 919 + (i % 8) * 161 + rand() * 54;
    const column = i % 8;
    // Uneven upper towers and a scalloped lower edge leave space for the fireworks.
    const crestOffset = [49, 43, 16, -46, -12, 51, 36, -14];
    const baseOffset = [-28, 4, 52, 8, -35, -8, 21, 7];
    const contour = row === 0 ? crestOffset[column] : row === 4 ? baseOffset[column] : 0;
    const y = 225 + row * 69 + (rand() - 0.5) * 63 + contour;
    const depth = Math.abs(y - 329) / 225;
    return {
      tile: tiles[Math.floor(rand() * (row === 0 ? 4 : tiles.length))],
      x, y, w: Math.min((x - 738) * 1.94, 367 + rand() * 165),
      h: 265 + rand() * 94 + (row === 0 && column === 3 ? 42 : 0),
      mirror: rand() < 0.5 ? -1 : 1,
      phase: rand() * Math.PI * 2,
      tilt: (rand() - 0.5) * 0.42,
      release: 1.03 + (x - 919) / 594 + depth * 0.48 + rand() * 0.22,
      speed: 820 + rand() * 480,
      lift: (y - 350) * 0.95 - 49 + rand() * 82,
    };
  });
}

const cache = new WeakMap<HTMLImageElement, ReturnType<typeof cloudBank>>();

function driftClouds(ctx: CanvasRenderingContext2D, bg: HTMLImageElement, t: number) {
  const clouds = cache.get(bg) ?? cloudBank(bg);
  if (!cache.has(bg)) cache.set(bg, clouds);
  for (const cloud of clouds) {
    const age = seg(t, cloud.release, cloud.release + 1.08);
    const returning = smooth(seg(t, 6.5 + (1930 - cloud.x) / 2500, 7.98));
    if (age >= 1 && returning === 0) continue;
    const travel = age < 1 ? age * age * (1.7 - 0.7 * age) : 0;
    const drift = age < 1 ? 0 : 1 - returning;
    const phase = t * Math.PI / 4 + cloud.phase;
    const x = cloud.x + travel * cloud.speed + 240 * drift + Math.sin(phase) * 7;
    const y = cloud.y + Math.cos(phase) * 6 + travel * cloud.lift;
    const opacity = age < 1 ? 1 - smooth(seg(age, 0.35, 1)) : returning;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.translate(x, y);
    ctx.rotate(cloud.tilt * (1 - travel));
    ctx.scale(cloud.mirror * (1 + travel * 0.65), 1 - travel * 0.52);
    ctx.drawImage(cloud.tile, -cloud.w / 2, -cloud.h / 2, cloud.w, cloud.h);
    ctx.restore();
  }
}

// The actual grille ends at x=740. Pulses follow the curves printed on the poster.
function gust(ctx: CanvasRenderingContext2D, t: number) {
  const strength = smooth(seg(t, 0.53, 1.19)) * (1 - smooth(seg(t, 3.1, 4.28)));
  if (!strength) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 14; i++) {
    const lane = i / 13;
    const cycle = (t * (1.37 + (i % 4) * 0.14) + i * 0.384) % 1;
    const reach = 735 + cycle * 970;
    const band = ctx.createLinearGradient(reach - 450, 0, reach, 0);
    band.addColorStop(0, 'rgba(166,215,255,0)');
    band.addColorStop(0.73, 'rgba(185,228,255,0.74)');
    band.addColorStop(1, 'rgba(243,251,255,0)');
    ctx.strokeStyle = band;
    const y = 190 + lane * 144;
    const bend = 18 * Math.sin(i * 21 + t * 3);
    ctx.beginPath();
    ctx.moveTo(741, y);
    ctx.bezierCurveTo(965, y - 86 + lane * 263 + bend, 1070, 36 + lane * 635, 1700, 166 + lane * 411);
    const alpha = strength * Math.sin(cycle * Math.PI);
    ctx.globalAlpha = alpha * 0.23;
    ctx.lineWidth = 12 + i % 5;
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.84;
    ctx.lineWidth = 1.8 + i % 3;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawFanWeather(ctx: CanvasRenderingContext2D, bg: HTMLImageElement, t: number) {
  gust(ctx, t);
  driftClouds(ctx, bg, t);
}
