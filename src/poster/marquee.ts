import { bulbIntensity } from './bulbTiming';
import type { PosterId } from './types';

// Measured centres on the full 1920px artwork. Each circuit follows a stroke.
// The first 2 branches at the cable terminal, feeding the base and curve together.
type Centre = readonly [number, number];
type Circuit = readonly (readonly Centre[])[];
const standard: Circuit = [
  [[794,634],[837,584],[878,544],[926,503],[970,459],[986,400],[964,340],[911,313],[854,319],[809,358]],
  [[853,663],[923,664],[993,663]],
  [[1131,656],[1100,601],[1089,536],[1090,469],[1099,403],[1131,344],[1189,321],[1246,344],[1272,402],[1278,467],[1277,534],[1268,597],[1239,653],[1187,673]],
  [[1386,371],[1423,327],[1478,315],[1532,339],[1556,397],[1543,458],[1503,502],[1456,543],[1413,585],[1382,631],[1372,678],[1440,662],[1507,661],[1575,661]],
  [[1666,321],[1728,321],[1788,320],[1851,319],[1838,372],[1807,429],[1779,487],[1754,545],[1730,605],[1710,666]],
];
const portable: Circuit = [
  [[858,620],[898,572],[936,533],[978,494],[1017,453],[1031,396],[1009,339],[960,314],[909,319],[867,356]],
  [[914,647],[979,647],[1044,647]],
  [[1169,641],[1139,588],[1128,526],[1127,461],[1134,399],[1162,342],[1217,320],[1272,342],[1297,398],[1305,460],[1305,525],[1297,586],[1271,640],[1222,659]],
  [[1404,369],[1438,327],[1489,315],[1539,339],[1565,395],[1555,453],[1519,494],[1478,533],[1438,574],[1407,618],[1397,663],[1463,647],[1527,647],[1590,647]],
  [[1668,321],[1728,321],[1789,320],[1851,319],[1839,371],[1808,426],[1781,482],[1755,538],[1734,594],[1718,652]],
];

const radius = 29;
function glassSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 2 * radius;
  const ctx = c.getContext('2d')!;
  ctx.translate(radius, radius);
  const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, radius);
  halo.addColorStop(0, '#a32108');
  halo.addColorStop(0.24, 'rgba(163,30,5,.93)');
  halo.addColorStop(1, 'rgba(170,35,6,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(-radius, -radius, c.width, c.height);
  const glass = ctx.createRadialGradient(-4, -6, 0, 0, 0, 15);
  glass.addColorStop(0, '#ffe4a7');
  glass.addColorStop(0.18, '#d89a54');
  glass.addColorStop(0.56, '#a95321');
  glass.addColorStop(0.83, '#c67832');
  glass.addColorStop(0.93, '#e6a048');
  glass.addColorStop(1, '#802708');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

let glass: HTMLCanvasElement | undefined;
const offsets = [0, 1, 10, 24, 38];
export function drawBulbs(ctx: CanvasRenderingContext2D, id: PosterId, t: number): void {
  const tracks = id === 'portable-power-stations' ? portable : standard;
  const sprite = glass ??= glassSprite();
  ctx.save();
  tracks.forEach((track, i) => {
    track.forEach(([x, y], j) => {
      const progress = (offsets[i] + j) / 47;
      const intensity = bulbIntensity(t, progress, ((x * 7 + y) % 23) / 22);
      if (intensity >= 1) return;
      // Fade the unpowered glass away to reveal the original light, never the frame.
      ctx.globalAlpha = 1 - intensity;
      ctx.drawImage(sprite, x - radius, y - radius);
    });
  });
  ctx.restore();
}
