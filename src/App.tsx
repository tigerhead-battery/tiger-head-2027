import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AssetSet, ProductConfig } from './types';
import { CATEGORIES, productsByCategory } from './data/categories';
import { loadAssets, ensureFonts, preloadAssets } from './renderer/AssetLoader';
import { PRODUCTS } from './data/categories';
import { tr, type Lang } from './data/i18n';
import { Header } from './components/Header';
import { CategorySelector } from './components/CategorySelector';
import { ProductSelector } from './components/ProductSelector';
import { GreetingPreview } from './components/GreetingPreview';
import { ExportPanel } from './components/ExportPanel';
import { DevOverlay, DevPanel } from './components/DevControls';

const QUERY = new URLSearchParams(window.location.search);
const IS_DEV = QUERY.has('dev');
const FIXED_PRODUCT = QUERY.get('product');
const FIXED_TIME = QUERY.has('t') ? Number(QUERY.get('t')) : null;

export default function App(): React.ReactElement {
  // 界面固定中文，贺卡内容统一英文
  const lang: Lang = 'zh';
  const [categoryId, setCategoryId] = useState<string>(() => {
    const fixed = FIXED_PRODUCT ? PRODUCTS.find((p) => p.id === FIXED_PRODUCT) : undefined;
    return fixed ? fixed.category : CATEGORIES[0].id;
  });
  const categoryProducts = useMemo(() => productsByCategory(categoryId), [categoryId]);
  const [product, setProduct] = useState<ProductConfig>(() => {
    const fixed = FIXED_PRODUCT ? PRODUCTS.find((p) => p.id === FIXED_PRODUCT) : undefined;
    return fixed ?? productsByCategory(CATEGORIES[0].id)[0];
  });
  const [assets, setAssets] = useState<AssetSet | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [devOverride, setDevOverride] = useState<Partial<ProductConfig>>({});
  const [devMode, setDevMode] = useState<boolean>(IS_DEV);
  const toastTimer = useRef<number>(0);
  const previewAnchorRef = useRef<HTMLDivElement>(null);

  // dev overrides apply on top of the selected product config
  const effectiveProduct = useMemo(
    () => (devMode ? ({ ...product, ...devOverride } as ProductConfig) : product),
    [product, devOverride, devMode],
  );

  // preload everything in the background for snappy switching
  useEffect(() => {
    void ensureFonts().then(() => preloadAssets(PRODUCTS));
  }, []);

  useEffect(() => {
    let alive = true;
    setAssets(null);
    void ensureFonts()
      .then(() => loadAssets(effectiveProduct))
      .then((set) => {
        if (alive) setAssets(set);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
    // only reload when the image/template actually changes
  }, [effectiveProduct.productImage, effectiveProduct.template, effectiveProduct.mascotImage, effectiveProduct.propImage]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const onSelectCategory = (id: string): void => {
    setCategoryId(id);
    const first = productsByCategory(id)[0];
    if (first) {
      setProduct(first);
      setDevOverride({});
      scrollToPreviewOnMobile();
    }
  };

  const onSelectProduct = (p: ProductConfig): void => {
    setProduct(p);
    setDevOverride({});
    scrollToPreviewOnMobile();
  };

  const scrollToPreviewOnMobile = (): void => {
    if (window.innerWidth <= 900) {
      requestAnimationFrame(() => {
        previewAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  return (
    <div className="app-shell">
      <Header lang={lang} />

      <main className="app-main">
        <div>
          <section className="panel">
            <h2 className="panel__title">
              <span className="step-badge">1</span>
              {tr(lang, 'step1')}
            </h2>
            <CategorySelector lang={lang} selected={categoryId} onSelect={onSelectCategory} />
          </section>

          <section className="panel">
            <h2 className="panel__title">
              <span className="step-badge">2</span>
              {tr(lang, 'step2')}
            </h2>
            <ProductSelector
              lang={lang}
              products={categoryProducts}
              selectedId={product.id}
              onSelect={onSelectProduct}
            />
          </section>

          <section className="panel">
            <h2 className="panel__title">
              <span className="step-badge">3</span>
              {tr(lang, 'step3')}
            </h2>
            {assets ? (
              <ExportPanel lang={lang} product={effectiveProduct} assets={assets} onToast={showToast} />
            ) : (
              <div style={{ padding: 12, color: 'var(--th-text-2)', fontWeight: 700 }}>Loading…</div>
            )}
          </section>
        </div>

        <div ref={previewAnchorRef} className="preview-panel">
          <section className="panel">
            {assets ? (
              <GreetingPreview
                lang={lang}
                product={effectiveProduct}
                assets={assets}
                fixedTime={FIXED_TIME}
                devMode={devMode}
                onToggleDev={() => setDevMode((v) => !v)}
                renderDevOverlay={
                  devMode
                    ? (stageRef) => (
                        <DevOverlay
                          stageRef={stageRef}
                          product={effectiveProduct}
                          onChange={(p) => setDevOverride(p)}
                        />
                      )
                    : undefined
                }
              />
            ) : (
              <div className="preview-stage" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                Loading…
              </div>
            )}
          </section>
        </div>
      </main>

      {devMode && (
        <DevPanel
          base={product}
          product={effectiveProduct}
          onChange={(p) => setDevOverride(p)}
          onReset={() => setDevOverride({})}
        />
      )}

      <div className={`th-toast${toast ? ' show' : ''}`} role="status">
        {toast}
      </div>
    </div>
  );
}
