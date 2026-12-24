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

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.replace(/\/$/, '') + '/' + path.replace(/^\//, '');
}

/** Preview player: prerendered video when available, realtime canvas otherwise. */
export function PosterPreview({
  lang,
  poster,
  assets,
  fixedTime,
  devMode,
  onToggleDev,
  renderDevOverlay,
}: Props): React.ReactElement {
  if (poster.renderingMode === 'prerendered' && poster.previewVideo && fixedTime == null) {
    return (
      <VideoPreview
        lang={lang}
        poster={poster}
        devMode={devMode}
        onToggleDev={onToggleDev}
        renderDevOverlay={renderDevOverlay}
      />
    );
  }
  return (
    <CanvasPreview
      lang={lang}
      poster={poster}
      assets={assets}
      fixedTime={fixedTime}
      devMode={devMode}
      onToggleDev={onToggleDev}
      renderDevOverlay={renderDevOverlay}
    />
  );
}

function VideoPreview({
  lang,
  poster,
  devMode,
  onToggleDev,
  renderDevOverlay,
}: Omit<Props, 'assets' | 'fixedTime'>): React.ReactElement {
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    const onFs = (): void => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    setVideoError(false);
    setPlaying(true);
    videoRef.current?.play().catch(() => setPlaying(false));
  }, [poster.id]);

  const togglePlay = (): void => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };
  const restart = (): void => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    void v.play();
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
        <video
          ref={videoRef}
          src={assetUrl(poster.previewVideo!)}
          muted
          loop
          autoPlay
          playsInline
          preload="auto"
          onError={() => setVideoError(true)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', background: '#101b45' }}
        />
        {videoError && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', flexDirection: 'column', gap: 12 }}>
            <div>视频加载失败</div>
            <Button size="middle" onClick={() => videoRef.current?.load()}>
              重试
            </Button>
          </div>
        )}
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

function CanvasPreview({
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
