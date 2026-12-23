import React, { useState } from 'react';
import { Button, Modal } from 'animal-island-ui';
import { tr, type Lang } from '../data/i18n';

interface Props {
  lang: Lang;
}

const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');

export function Header({ lang }: Props): React.ReactElement {
  const [helpOpen, setHelpOpen] = useState(false);
  return (
    <header className="app-header">
      <div className="app-header__brand">
        <img
          className="app-header__logo app-header__logo--full"
          src={`${base}/assets/brand/logo-strip.png`}
          alt="Tiger Head Battery 虎头牌"
        />
        <div className="app-header__titles">
          <span className="app-header__title">{tr(lang, 'appTitle')}</span>
          <span className="app-header__subtitle">{tr(lang, 'appSubtitle')}</span>
        </div>
      </div>
      <div className="app-header__spacer" />
      <div className="app-header__actions">
        <Button size="middle" onClick={() => setHelpOpen(true)}>
          {tr(lang, 'help')}
        </Button>
      </div>
      <Modal
        open={helpOpen}
        title={tr(lang, 'help')}
        onClose={() => setHelpOpen(false)}
        footer={null}
        width={520}
      >
        <ol style={{ lineHeight: 2, paddingLeft: 20, margin: 0 }}>
          <li>在左侧选择产品类别（干电池 / 汽车蓄电池 / 户外储能 / 风扇 / 夹子灯 / Fufu机）。</li>
          <li>选择具体产品型号，右侧立即自动生成动态新年贺卡。</li>
          <li>使用播放 / 暂停 / 重新播放预览完整 6 秒动画，可全屏查看。</li>
          <li>点击下载按钮导出 GIF 动态贺卡或 MP4 视频，发送给海外客户。</li>
        </ol>
      </Modal>
    </header>
  );
}
