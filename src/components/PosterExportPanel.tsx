import React, { useEffect, useRef, useState } from 'react';
import { Button, Progress } from 'animal-island-ui';
import type { PosterAssets, PosterConfig } from '../poster/types';
import { tr, type Lang } from '../data/i18n';
import { checkMp4Support } from '../export/exportMP4';
import {
  exportPosterGIF,
  exportPosterMP4,
  gifFileName,
  mp4FileName,
  type ExportHandle,
} from '../poster/posterExport';
import { downloadBlob } from '../export/fileName';

interface Props {
  lang: Lang;
  poster: PosterConfig;
  assets: PosterAssets;
  onToast: (message: string) => void;
}

type JobKind = 'gif' | 'mp4' | null;

export function PosterExportPanel({ lang, poster, assets, onToast }: Props): React.ReactElement {
  const [job, setJob] = useState<JobKind>(null);
  const [progress, setProgress] = useState(0);
  const [mp4Note, setMp4Note] = useState<string | null>(null);
  const handleRef = useRef<ExportHandle | null>(null);

  useEffect(() => {
    return () => handleRef.current?.cancel();
  }, []);

  useEffect(() => {
    handleRef.current?.cancel();
    setJob(null);
    setProgress(0);
  }, [poster.id]);

  const runJob = async (kind: Exclude<JobKind, null>): Promise<void> => {
    if (job) return;
    setJob(kind);
    setProgress(0);
    try {
      if (poster.renderingMode === 'prerendered') {
        // pre-rendered: fetch the finished file and download directly
        const path = kind === 'gif' ? poster.downloadGifFile : poster.previewVideo;
        if (!path) throw new Error('missing prerendered file');
        const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
        const res = await fetch(`${base}/${path}`);
        if (!res.ok) throw new Error(`文件加载失败: ${res.status}`);
        const blob = await res.blob();
        downloadBlob(
          blob,
          kind === 'gif' ? gifFileName(poster) : mp4FileName(poster),
        );
        setProgress(1);
      } else if (kind === 'gif') {
        const handle = exportPosterGIF(poster, assets, setProgress);
        handleRef.current = handle;
        const blob = await handle.promise;
        downloadBlob(blob, gifFileName(poster));
      } else {
        const support = await checkMp4Support(1920, 30);
        if (!support.supported) {
          setMp4Note(tr(lang, 'mp4Unsupported'));
          setJob(null);
          return;
        }
        setMp4Note(null);
        const handle = exportPosterMP4(poster, assets, setProgress);
        handleRef.current = handle;
        const blob = await handle.promise;
        downloadBlob(blob, mp4FileName(poster));
      }
    } catch (err) {
      if ((err as Error).message !== 'cancelled') {
        onToast((err as Error).message);
      }
    } finally {
      handleRef.current = null;
      setJob(null);
      setProgress(0);
    }
  };

  const busy = job !== null;

  return (
    <div>
      <div className="export-grid">
        <Button
          type="primary"
          size="large"
          loading={job === 'gif'}
          disabled={busy && job !== 'gif'}
          onClick={() => void runJob('gif')}
        >
          {tr(lang, 'downloadGifWide')}
        </Button>
        <Button
          size="large"
          loading={job === 'mp4'}
          disabled={busy && job !== 'mp4'}
          onClick={() => void runJob('mp4')}
        >
          {tr(lang, 'downloadMp4')}
        </Button>
      </div>

      {busy && (
        <div className="progress-row" role="status" aria-live="polite">
          <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--th-text-2)', whiteSpace: 'nowrap' }}>
            {tr(lang, 'generating')}
          </span>
          <div style={{ flex: 1 }}>
            <Progress percent={Math.round(progress * 100)} size="small" />
          </div>
          <Button size="small" className="cancel-btn" onClick={() => handleRef.current?.cancel()}>
            {tr(lang, 'cancel')}
          </Button>
        </div>
      )}

      {mp4Note && <div className="export-note">⚠️ {mp4Note}</div>}
    </div>
  );
}
