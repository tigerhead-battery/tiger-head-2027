# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: greeting.spec.ts >> Tiger Head 2027 Poster — formation animation >> poster preview keeps the 16:9 aspect (no cropping)
- Location: tests\greeting.spec.ts:97:3

# Error details

```
Error: expect(received).toBeTruthy()

Received: null
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - generic [ref=e5]:
      - img "Tiger Head Battery 虎头牌" [ref=e6]
      - generic [ref=e7]:
        - generic [ref=e8]: 2027 New Year Greeting Maker
        - generic [ref=e9]: 2027新年贺卡生成器
    - button "使用说明" [ref=e11] [cursor=pointer]
  - main [ref=e13]:
    - generic [ref=e14]:
      - generic [ref=e15]:
        - heading "1 选择海报" [level=2] [ref=e16]:
          - generic [ref=e17]: "1"
          - text: 选择海报
        - generic [ref=e18]:
          - button "干电池 Dry Batteries" [pressed] [ref=e19] [cursor=pointer]:
            - generic [ref=e26]:
              - text: 干电池
              - generic [ref=e27]: Dry Batteries
          - button "汽车蓄电池 Automotive Batteries" [ref=e28] [cursor=pointer]:
            - img [aria-hidden] [ref=e30]:
              - generic [ref=e34]: 12V
            - generic [ref=e35]:
              - text: 汽车蓄电池
              - generic [ref=e36]: Automotive Batteries
          - button "户外储能 Portable Power Stations" [ref=e37] [cursor=pointer]:
            - generic [ref=e44]:
              - text: 户外储能
              - generic [ref=e45]: Portable Power Stations
          - button "夹子灯 Clip Lights" [ref=e46] [cursor=pointer]:
            - generic [ref=e56]:
              - text: 夹子灯
              - generic [ref=e57]: Clip Lights
          - button "风扇 Fans" [ref=e58] [cursor=pointer]:
            - generic [ref=e65]:
              - text: 风扇
              - generic [ref=e66]: Fans
          - button "Fufu机 Fufu Makers" [ref=e67] [cursor=pointer]:
            - generic [ref=e75]:
              - text: Fufu机
              - generic [ref=e76]: Fufu Makers
      - generic [ref=e77]:
        - heading "2 Step 2 · 下载新年贺卡" [level=2] [ref=e78]:
          - generic [ref=e79]: "2"
          - text: Step 2 · 下载新年贺卡
        - generic [ref=e81]:
          - button "下载 GIF (960×540)" [ref=e82] [cursor=pointer]
          - button "下载 MP4 视频" [ref=e84] [cursor=pointer]
    - generic [ref=e91]:
      - button "暂停" [ref=e92] [cursor=pointer]
      - button "重新播放" [ref=e94] [cursor=pointer]
      - button "全屏预览" [ref=e96] [cursor=pointer]
      - generic "Dry Batteries" [ref=e98]: "当前贺卡: 干电池"
  - status
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | const CATEGORIES = ['干电池', '汽车蓄电池', '户外储能', '风扇', '夹子灯', 'Fufu机'];
  4   | 
  5   | /** Mean brightness of a canvas region (0..255). */
  6   | function regionBrightness(
  7   |   ctx: CanvasRenderingContext2D,
  8   |   x: number,
  9   |   y: number,
  10  |   w: number,
  11  |   h: number,
  12  | ): number {
  13  |   const d = ctx.getImageData(x, y, w, h).data;
  14  |   let sum = 0;
  15  |   let n = 0;
  16  |   for (let i = 0; i < d.length; i += 4) {
  17  |     sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
  18  |     n++;
  19  |   }
  20  |   return sum / n;
  21  | }
  22  | 
  23  | test.describe('Tiger Head 2027 Poster — formation animation', () => {
  24  |   test('loads with six posters and default preview', async ({ page }) => {
  25  |     await page.goto('/');
  26  |     await expect(page.getByText('2027新年贺卡生成器')).toBeVisible();
  27  |     for (const name of CATEGORIES) {
  28  |       await expect(page.getByRole('button', { name: new RegExp(name) }).first()).toBeVisible();
  29  |     }
  30  |     await expect(page.locator('.preview-stage canvas, .preview-stage video').first()).toBeVisible();
  31  |   });
  32  | 
  33  |   test('dry battery: 2027 is NOT fully lit at frame 0, lights up progressively', async ({ page }) => {
  34  |     // digit 0 (the first "2") region in the 1920x1080 design space
  35  |     const region = { x: 675, y: 230, w: 400, h: 570 };
  36  |     const read = async (t: number): Promise<number> => {
  37  |       await page.goto(`/?poster=dry-batteries&t=${t}`);
  38  |       await page.waitForSelector('.preview-stage canvas', { timeout: 20000 });
  39  |       await page.waitForTimeout(1100);
  40  |       return page.locator('.preview-stage canvas').evaluate(
  41  |         (el, args) => {
  42  |           const c = el as HTMLCanvasElement;
  43  |           const ctx = c.getContext('2d')!;
  44  |           const sx = c.width / 1920;
  45  |           const sy = c.height / 1080;
  46  |           const d = ctx.getImageData(args.x * sx, args.y * sy, args.w * sx, args.h * sy).data;
  47  |           let sum = 0;
  48  |           let n = 0;
  49  |           for (let i = 0; i < d.length; i += 4) {
  50  |             sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
  51  |             n++;
  52  |           }
  53  |           return sum / n;
  54  |         },
  55  |         { x: region.x, y: region.y, w: region.w, h: region.h },
  56  |       );
  57  |     };
  58  | 
  59  |     const b0 = await read(0);
  60  |     const bMid = await read(2.3);
  61  |     const bLate = await read(5);
  62  | 
  63  |     // frame 0: dark outline only — must be far darker than the lit state
  64  |     expect(b0, 'frame 0 must not contain a fully lit digit').toBeLessThan(bLate * 0.55);
  65  |     // mid frame: forming started but not complete
  66  |     expect(bMid, 'mid frame should show partial formation').toBeGreaterThan(b0 * 1.15);
  67  |     // lit frame: near original poster brightness
  68  |     expect(bLate, 'lit frame should reach poster brightness').toBeGreaterThan(90);
  69  |   });
  70  | 
  71  |   test('every poster renders a non-blank frame at t=4.8', async ({ page }) => {
  72  |     for (const pid of [
  73  |       'dry-batteries',
  74  |       'automotive-batteries',
  75  |       'portable-power-stations',
  76  |       'clip-lights',
  77  |       'fans',
  78  |       'fufu-makers',
  79  |     ]) {
  80  |       await page.goto(`/?poster=${pid}&t=4.8`);
  81  |       await page.waitForSelector('.preview-stage canvas');
  82  |       await page.waitForTimeout(900);
  83  |       const stats = await page.locator('.preview-stage canvas').evaluate((el) => {
  84  |         const c = el as HTMLCanvasElement;
  85  |         const ctx = c.getContext('2d')!;
  86  |         const data = ctx.getImageData(0, 0, c.width, c.height).data;
  87  |         const seen = new Set<number>();
  88  |         for (let i = 0; i < data.length; i += 40) {
  89  |           seen.add(((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4));
  90  |         }
  91  |         return seen.size;
  92  |       });
  93  |       expect(stats, `poster ${pid} should render a rich frame`).toBeGreaterThan(120);
  94  |     }
  95  |   });
  96  | 
  97  |   test('poster preview keeps the 16:9 aspect (no cropping)', async ({ page }) => {
  98  |     await page.goto('/');
  99  |     const box = await page.locator('.preview-stage').boundingBox();
> 100 |     expect(box).toBeTruthy();
      |                 ^ Error: expect(received).toBeTruthy()
  101 |     const ratio = box!.width / box!.height;
  102 |     expect(Math.abs(ratio - 16 / 9)).toBeLessThan(0.05);
  103 |   });
  104 | 
  105 |   test('GIF download produces a real animated GIF', async ({ page }) => {
  106 |     test.setTimeout(300_000);
  107 |     await page.goto('/');
  108 |     await page.waitForSelector('.preview-stage canvas, .preview-stage video');
  109 |     const [download] = await Promise.all([
  110 |       page.waitForEvent('download', { timeout: 240_000 }),
  111 |       page.getByRole('button', { name: /960/ }).click(),
  112 |     ]);
  113 |     expect(download.suggestedFilename()).toMatch(/^TigerHead_2027_\w+_540\.gif$/);
  114 |     const path = await download.path();
  115 |     const size = (await import('node:fs')).statSync(path).size;
  116 |     expect(size).toBeGreaterThan(50_000);
  117 |     expect(size).toBeLessThan(8_000_000);
  118 |   });
  119 | });
  120 | 
  121 | declare global {
  122 |   // helper kept for TS module scope
  123 |   // eslint-disable-next-line @typescript-eslint/no-unused-vars
  124 |   type __Unused = typeof regionBrightness;
  125 | }
  126 | 
```