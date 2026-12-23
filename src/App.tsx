import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'animal-island-ui';
import type { CategoryMeta } from './types';
import type { PosterAssets, PosterConfig } from './poster/types';
import postersJson from './poster/posters.json';
import { loadPosterAssets } from './poster/posterAssets';
import { tr, type Lang } from './data/i18n';
import { Header } from './components/Header';
import { CategorySelector } from './components/CategorySelector';
import { PosterPreview } from './components/PosterPreview';
import { PosterExportPanel } from './components/PosterExportPanel';

const POSTERS = postersJson as PosterConfig[];
const QUERY = new URLSearchParams(window.location.search);
const IS_DEV = QUERY.has('dev');
const FIXED_POSTER = QUERY.get('poster');
const FIXED_TIME = QUERY.has('t') ? Number(QUERY.get('t')) : null;

const POSTER_ICONS: Record<string, string> = {
  'dry-batteries': 'battery',
  'automotive-batteries': 'car-battery',
  'portable-power-stations': 'power-station',
  'clip-lights': 'light',
  fans: 'fan',
  'fufu-makers': 'fufu',
};

/** Map the six posters onto the shared category selector. */
const CATEGORIES: CategoryMeta[] = POSTERS.map((p) => ({
  id: p.id,
  nameEn: p.categoryName,
  nameZh: p.categoryNameZh,
  icon: POSTER_ICONS[p.id] ?? 'battery',
}));

export default function App(): React.ReactElement {
  // 界面固定中文，贺卡内容统一英文
  const lang: Lang = 'zh';
  const [posterId, setPosterId] = useState<string>(() => {
    const fixed = FIXED_POSTER ? POSTERS.find((p) => p.id === FIXED_POSTER) : undefined;
    return fixed ? fixed.id : POSTERS[0].id;
  });
  const poster = useMemo(() => POSTERS.find((p) => p.id === posterId) ?? POSTERS[0], [posterId]);

  const [assets, setAssets] = useState<PosterAssets | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number>(0);

  useEffect(() => {
    let alive = true;
    setAssets(null);
    setLoadError(null);
    loadPosterAssets(poster)
      .then((set) => {
        if (alive) setAssets(set);
      })
      .catch((err: unknown) => {
        if (alive) setLoadError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      alive = false;
    };
  }, [poster, retryTick]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const onSelectCategory = (id: string): void => {
    setPosterId(id);
  };

  return (
    <div className="app-shell">
      <Header lang={lang} />

      <main className="app-main app-main--poster">
        <div>
          <section className="panel">
            <h2 className="panel__title">
              <span className="step-badge">1</span>
              {tr(lang, 'step1Poster')}
            </h2>
            <CategorySelector lang={lang} selected={posterId} onSelect={onSelectCategory} categories={CATEGORIES} />
          </section>

          <section className="panel">
            <h2 className="panel__title">
              <span className="step-badge">2</span>
              {tr(lang, 'step2Download')}
            </h2>
            {assets ? (
              <PosterExportPanel lang={lang} poster={poster} assets={assets} onToast={showToast} />
            ) : loadError ? (
              <div style={{ padding: 12 }}>
                <div style={{ color: 'var(--th-red)', fontWeight: 800, marginBottom: 10 }}>
                  {tr(lang, 'loadFailed')}
                </div>
                <Button size="middle" onClick={() => setRetryTick((v) => v + 1)}>
                  {tr(lang, 'retry')}
                </Button>
              </div>
            ) : (
              <div style={{ padding: 12, color: 'var(--th-text-2)', fontWeight: 700 }}>Loading…</div>
            )}
          </section>
        </div>

        <div className="preview-panel">
          <section className="panel">
            {assets ? (
              <PosterPreview
                lang={lang}
                poster={poster}
                assets={assets}
                fixedTime={FIXED_TIME}
              />
            ) : loadError ? (
              <div className="preview-stage preview-stage--wide" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', flexDirection: 'column', gap: 12 }}>
                <div>{tr(lang, 'loadFailed')}</div>
                <Button size="middle" onClick={() => setRetryTick((v) => v + 1)}>
                  {tr(lang, 'retry')}
                </Button>
              </div>
            ) : (
              <div className="preview-stage preview-stage--wide" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                Loading…
              </div>
            )}
          </section>
        </div>
      </main>

      <div className={`th-toast${toast ? ' show' : ''}`} role="status">
        {toast}
      </div>
    </div>
  );
}
