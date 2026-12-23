# Tiger Head Battery · 2027 New Year Greeting Maker

Tiger Head Battery 2027 新年动态贺卡在线生成器。
业务人员选择产品 → 浏览器实时渲染动态贺卡 → 下载 GIF / PNG / MP4，一键复制英文祝福语。

纯静态前端，无需服务器、数据库或任何 API Key。

## 快速开始

```bash
npm install
npm run dev        # http://127.0.0.1:5173/tiger-head-2027/
npm run build      # 生产构建到 dist/（含 tsc 类型检查）
npm run preview    # 本地预览生产构建
```

## 功能

- **六大产品类别**：干电池 / 汽车蓄电池 / 户外储能 / 风扇 / 夹子灯 / Fufu机
- **四套动画引擎**
  - 电源点亮（干电池·花园 / 汽车蓄电池·车库 / 户外储能·露营）
  - 风扇吹散云朵 2027 → 金色 2027
  - 夹子灯光束照亮黑暗中的 2027
  - Fufu 蒸汽汇聚成形金色 2027
- **真实导出**
  - GIF 720×720 / 15fps / 90 帧（Web Worker + gifenc 浏览器端编码）
  - MP4 1080×1080 / 30fps / H.264（WebCodecs + mp4-muxer，不支持时明确提示）
- 播放 / 暂停 / 重播 / 全屏预览，6 秒无缝循环
- 界面固定中文，贺卡内容统一英文（完整虎头牌官方 Logo）
- 移动端自适应

## 添加新产品

1. 将透明 PNG/WebP 产品图放入 `public/assets/products/<类别>/`
2. 在 `src/data/products.json` 复制一条配置并调整：
   - `placement` 产品位置与宽度（等比缩放）
   - `numbers` 2027 数字区域
   - `wire` / `fan` / `light` / `steam` 特效起点（按模板选用）
3. 刷新页面即可，动画模板自动复用。

调试模式：访问 `?dev=1`，可拖动画布上的手柄实时调整位置，并导出调好的 JSON。

## 测试

```bash
node tools/screenshot.mjs shots          # 六个代表产品关键帧截图
node tools/test-exports.mjs <productId>  # 真实 GIF/PNG/MP4 下载测试（Edge headless）
npm run test                             # Playwright 测试（需可用的浏览器）
```

关键帧规范：0.0 / 1.0 / 2.0 / 3.0 / 4.5 / 5.9 秒。

## 部署（GitHub Pages）

`.github/workflows/deploy.yml` 已配置：推送到 `main` 分支自动构建并发布到 Pages。
目标组织账号：`tigerhead-battery`（新仓库 `tiger-head-2027`，与旧站 `christmas-page` 互不覆盖）。
发布地址：`https://tigerhead-battery.github.io/tiger-head-2027/`（✅ 已于 2026-12-23 上线并验证）
构建时以仓库名作为子路径（`BASE_PATH=/<repo>/`），本地覆盖可用：

```bash
BASE_PATH=/tiger-head-2027/ npm run build
```

## 技术架构

| 层 | 说明 |
| --- | --- |
| 渲染 | Canvas 2D 分层渲染（1080×1080 设计坐标系），12 层结构 |
| 时间轴 | 确定性 `renderFrame(ctx, t, config)`，固定种子 PRNG，预览与导出共用 |
| 数字 | Nunito 900 逐数字蒙版 → 灯管 / 云朵 / 受光 / 蒸汽四套效果共用采样 |
| 素材 | 用户提供：真实产品图（等比缩放）、官方虎头 IP、Tiger Head Logo |
| UI | animal-island-ui v4.1.1（Animal Island 设计体系） |

品牌名称统一为 **Tiger Head Battery**。
