import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from 'animal-island-ui';
import type { PosterAssets, PosterConfig } from '../poster/types';
import { renderPosterFrame, POSTER_W, POSTER_H } from '../poster/PosterEngine';
import { POSTER_DURATION } from '../poster/PosterEngine';
import { wrapTime } from '../renderer/Timeline';
import { tr, type Lang } from '../data/i18n';

interface Props {
  lang: Lang;
  poster: PosterConfig;
  assets: PosterAssets;
  fixedTime?: number | null;
  devMode?: boolean;
  onToggleDev?: () => void;
  renderDevOverlay?: (stageRef: React.RefObject<HTMLDivElement | null>) => React.ReactNode;
}

/**
 * 16:9 poster preview player. Pausing, tab-hidden and off-screen
 * states stop unnecessary redraws.
 */
export function PosterPreview({
  lang,
  poster,
  assets,
  fixedTime,
  devMode,
  onToggleDev,
  renderDevOverlay,
}: Props): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const playingRef = useRef(fixedTime == null);
  const timeRef = useRef(fixedTime ?? 0);
  const lastTickRef = useRef(0);
  const dirtyRef = useRef(true);
  const [playing, setPlaying] = useState(fixedTime == null);
  const [fullscreen, setFullscreen] = useState(false);

  const draw = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(canvas.width / POSTER_W, 0, 0, canvas.height / POSTER_H, 0, 0);
      renderPosterFrame(ctx, wrapTime(t, POSTER_DURATION), poster, assets);
      dirtyRef.current = false;
    },
    [poster, assets],
  );

  // resize canvas to stage size * devicePixelRatio (capped)
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ro = new ResizeObserver(() => {
      const rect = stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(2, Math.round(rect.width * dpr));
      canvas.height = Math.max(2, Math.round((rect.width * dpr * POSTER_H) / POSTER_W));
      dirtyRef.current = true;
    });
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  // playback loop — only repaints when time advanced or state changed
  useEffect(() => {
    lastTickRef.current = performance.now();
    const loop = (now: number): void => {
      rafRef.current = requestAnimationFrame(loop);
      const dt = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;
      if (document.hidden) return;
      if (playingRef.current) {
        timeRef.current = wrapTime(timeRef.current + Math.min(dt, 0.1), POSTER_DURATION);
        draw(timeRef.current);
      } else if (dirtyRef.current) {
        draw(timeRef.current);
      }
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [draw]);

  // reset on poster change
  useEffect(() => {
    timeRef.current = fixedTime ?? 0;
    playingRef.current = fixedTime == null;
    setPlaying(fixedTime == null);
    dirtyRef.current = true;
  }, [poster.id, fixedTime]);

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
        className={`preview-stage preview-stage--wide${fullscreen ? ' preview-stage--fullscreen' : ''}`}
      >
        <canvas ref={canvasRef} width={POSTER_W} height={POSTER_H} />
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
        <span className="preview-name" title={poster.categoryName}>
          {tr(lang, 'nowShowing')}: {lang === 'zh' ? poster.categoryNameZh : poster.categoryName}
        </span>
      </div>
    </div>
  );
}
