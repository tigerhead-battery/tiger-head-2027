export type Lang = 'zh' | 'en';

export const STRINGS: Record<string, { zh: string; en: string }> = {
  appTitle: { zh: '2027 New Year Greeting Maker', en: '2027 New Year Greeting Maker' },
  appSubtitle: { zh: '2027新年贺卡生成器', en: 'Tiger Head Battery Greeting Card Maker' },
  step1: { zh: 'Step 1 · 选择产品类别', en: 'Step 1 · Choose a Category' },
  step2: { zh: 'Step 2 · 选择产品型号', en: 'Step 2 · Choose a Product' },
  step3: { zh: 'Step 3 · 下载新年贺卡', en: 'Step 3 · Download Your Greeting' },
  help: { zh: '使用说明', en: 'How to use' },
  play: { zh: '播放', en: 'Play' },
  pause: { zh: '暂停', en: 'Pause' },
  restart: { zh: '重新播放', en: 'Replay' },
  fullscreen: { zh: '全屏预览', en: 'Fullscreen' },
  downloadGif: { zh: '下载 GIF (720p)', en: 'Download GIF (720p)' },
  downloadGifWide: { zh: '下载 GIF (960×540)', en: 'Download GIF (960×540)' },
  downloadCover: { zh: '下载封面 PNG', en: 'Download Cover PNG' },
  loadFailed: { zh: '素材加载失败，请检查网络后重试', en: 'Failed to load assets, please retry' },
  retry: { zh: '重试', en: 'Retry' },
  step1Poster: { zh: '选择海报', en: 'Choose a Poster' },
  step2Download: { zh: 'Step 2 · 下载新年贺卡', en: 'Step 2 · Download Your Greeting' },
  downloadGifLite: { zh: '轻量 GIF (540p)', en: 'Lite GIF (540p)' },
  downloadPng: { zh: '下载 PNG (1080p)', en: 'Download PNG (1080p)' },
  downloadPngHd: { zh: '高清 PNG (2160p)', en: 'HD PNG (2160p)' },
  downloadMp4: { zh: '下载 MP4 视频', en: 'Download MP4 Video' },
  mp4Unsupported: {
    zh: '当前浏览器不支持 MP4 编码，请使用最新版 Chrome / Edge，或直接下载 GIF。',
    en: 'MP4 encoding is not supported in this browser. Please use the latest Chrome / Edge, or download the GIF instead.',
  },
  generating: { zh: '正在生成贺卡…', en: 'Generating your greeting…' },
  cancel: { zh: '取消', en: 'Cancel' },
  copyBlessing: { zh: '复制英文祝福语', en: 'Copy English Greeting' },
  copied: { zh: '已复制，快去发送给客户吧！', en: 'Copied! Send it to your customer 🎉' },
  blessingTitle: { zh: '客户祝福语（英文）', en: 'Customer Greeting (EN)' },
  nowShowing: { zh: '当前贺卡', en: 'Now Showing' },
  exportProgress: { zh: '导出进度', en: 'Export progress' },
  devPanel: { zh: '调整布局', en: 'Adjust Layout' },
};

export function tr(lang: Lang, key: string): string {
  const s = STRINGS[key];
  if (!s) return key;
  return s[lang];
}

export const BLESSING_TEXT = `Happy New Year 2027!

Thank you for your continued trust and support.

May the coming year bring you happiness, prosperity and new opportunities.

We look forward to another wonderful year together.

Warm wishes from Tiger Head Battery.`;

/** Short line rendered on the card itself. */
export const CARD_TAGLINE = 'Wishing you joy, success and prosperity.';
export const BRAND_SLOGAN = 'Power Your Life';
export const BRAND_NAME = 'Tiger Head Battery';
