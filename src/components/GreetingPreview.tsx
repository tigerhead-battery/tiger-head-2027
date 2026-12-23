import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from 'animal-island-ui';
import type { AssetSet, ProductConfig } from '../types';
import { renderFrame, DURATION, DESIGN_W, DESIGN_H } from '../renderer/RenderEngine';
import { wrapTime } from '../renderer/Timeline';
import { tr, type Lang } from '../data/i18n';

interface Props {
  lang: Lang;
  product: ProductConfig;
  assets: AssetSet;
  /** fixed render time for deterministic testing (pauses playback) */
  fixedTime?: number | null;
  /** show the layout-adjust toggle */
  devMode?: boolean;
  onToggleDev?: () => void;
  /** dev overlay handle renderer (optional) */
  renderDevOverlay?: (stageRef: React.RefObject<HTMLDivElement | null>) => React.ReactNode;
}

/**
 * Live preview player: requestAnimationFrame driven, deterministic time,
 * play / pause / replay / seek / fullscreen.
 */
export function GreetingPreview({ lang, product, assets, fixedTime, devMode, onToggleDev, renderDevOverlay }: Props): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const playingRef = useRef(true);
  const timeRef = useRef(fixedTime ?? 0);
  const lastTickRef = useRef(0);
  const [playing, setPlaying] = useState(fixedTime == null);
  const [fullscreen, setFullscreen] = useState(false);

  const draw = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const scale = canvas.width / DESIGN_W;
      ctx.setTransform(scale, 0, 0, scale * (DESIGN_H / DESIGN_W), 0, 0);
      renderFrame(ctx, wrapTime(t), product, assets);
    },
    [product, assets],
  );

  // resize canvas to stage size * devicePixelRatio
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ro = new ResizeObserver(() => {
      const rect = stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(2, Math.round(rect.width * dpr));
      canvas.height = Math.max(2, Math.round(rect.width * dpr));
      draw(timeRef.current);
    });
    ro.observe(stage);
    return () => ro.disconnect();
  }, [draw]);

  // playback loop
  useEffect(() => {
    lastTickRef.current = performance.now();
    const loop = (now: number): void => {
      const dt = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;
      if (playingRef.current) {
        timeRef.current = wrapTime(timeRef.current + Math.min(dt, 0.1));
      }
      draw(timeRef.current);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [draw]);

  // reset on product change
  useEffect(() => {
    timeRef.current = fixedTime ?? 0;
    playingRef.current = fixedTime == null;
    setPlaying(fixedTime == null);
  }, [product.id, fixedTime]);

  // fullscreen state tracking
  useEffect(() => {
    const onFs = (): void => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const togglePlay = (): void => {
    playingRef.current = !playingRef.current;
    setPlaying(playingRef.current);
  };

  const restart = (): void => {
    timeRef.current = 0;
    playingRef.current = true;
    setPlaying(true);
  };

  const toggleFullscreen = (): void => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (stageRef.current) {
      void stageRef.current.requestFullscreen();
    }
  };

  return (
    <div>
      <div
        ref={stageRef}
        className={`preview-stage${fullscreen ? ' preview-stage--fullscreen' : ''}`}
      >
        <canvas ref={canvasRef} width={DESIGN_W} height={DESIGN_H} />
        {renderDevOverlay?.(stageRef)}
      </div>
      <div className="preview-toolbar">
        <Button type="primary" size="middle" onClick={togglePlay}>
          {tr(lang, playing ? 'pause' : 'play')}
        </Button>
        <Button size="middle" onClick={restart}>
          {tr(lang, 'restart')}
        </Button>
        <Button size="middle" onClick={toggleFullscreen}>
          {tr(lang, 'fullscreen')}
        </Button>
        {onToggleDev && (
          <Button size="middle" type={devMode ? 'primary' : 'default'} onClick={onToggleDev}>
            {tr(lang, 'devPanel')}
          </Button>
        )}
        <span className="preview-name" title={product.name}>
          {tr(lang, 'nowShowing')}: {lang === 'zh' ? product.nameZh : product.name}
        </span>
      </div>
    </div>
  );
}
