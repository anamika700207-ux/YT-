import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, Film, Loader2, Scissors, Sparkles } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { convertBlobToMp4IfPossible, triggerBlobDownload } from '../lib/videoRenderer';
import type { ResolutionPreset, SavedCreation } from '../types/studio';

interface VideoResultCardProps {
  creation: SavedCreation;
  onOpenInEditor?: (creation: SavedCreation) => void;
}

const DOWNLOAD_QUALITIES: Array<{ value: ResolutionPreset; label: string }> = [
  { value: '480p', label: '480p' },
  { value: '720p', label: '720p HD' },
  { value: '1080p', label: '1080p Full HD' },
];

export const VideoResultCard: React.FC<VideoResultCardProps> = ({ creation, onOpenInEditor }) => {
  const { lang, t } = useLanguage();
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [downloadingQuality, setDownloadingQuality] = useState<ResolutionPreset | null>(null);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(creation.blob);
    setVideoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [creation.blob]);

  const handleDownloadQuality = async (quality: ResolutionPreset) => {
    setDownloadingQuality(quality);
    setDownloadNote(null);
    try {
      const { blob, ext } = await convertBlobToMp4IfPossible(
        creation.blob,
        (msg) => setDownloadNote(msg),
        quality,
        lang
      );
      const safeName = creation.title.replace(/[^\w\u0980-\u09FF-]+/g, '_').slice(0, 40) || 'movie';
      triggerBlobDownload(blob, `${safeName}-${quality}.${ext}`);
      const qLabel =
        quality === '720p' ? '720p HD' : quality === '1080p' ? '1080p Full HD' : quality;
      setDownloadNote(
        ext === 'mp4'
          ? t(`${qLabel} MP4 download complete!`, `${qLabel} MP4 ডাউনলোড সম্পন্ন!`)
          : t(`${qLabel} downloaded as WebM.`, `${qLabel} WebM হিসেবে ডাউনলোড হয়েছে।`)
      );
    } finally {
      setDownloadingQuality(null);
    }
  };

  return (
    <div className="cinema-frame-corners rounded-3xl studio-glass-elevated p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              {t('Master Cut Ready', 'মাস্টার ভিডিও প্রস্তুত')}
            </span>
            <span className="text-slate-600">·</span>
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                creation.engineMode === 'real-ai-model' ? 'text-emerald-200' : 'text-amber-200'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {creation.engineMode === 'real-ai-model'
                ? t(`Real AI Video (${creation.modelName})`, `আসল AI ভিডিও (${creation.modelName})`)
                : t(
                    `Studio Motion (${creation.modelName})`,
                    `স্টুডিও মোশন (${creation.modelName})`
                  )}
            </span>
          </div>
          <h3 className="mt-1.5 text-lg font-bold text-white">{creation.title}</h3>
        </div>
        <div className="text-xs text-slate-300 font-mono-tabular">
          {creation.aspectRatio} · {creation.resolution} · {Math.round(creation.durationSec)}s
        </div>
      </div>

      {videoUrl && (
        <div className="overflow-hidden rounded-2xl border border-amber-400/20 bg-black shadow-[0_12px_36px_rgba(0,0,0,0.8)] flex justify-center">
          <video
            src={videoUrl}
            controls
            playsInline
            className="max-h-[420px] w-auto max-w-full"
          />
        </div>
      )}

      {downloadNote && (
        <p className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-3 py-2 text-xs text-violet-200">
          {downloadNote}
        </p>
      )}

      <div className="space-y-2.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-amber-200/90">
          {t('Download Master MP4:', 'পছন্দের কোয়ালিটিতে MP4 ডাউনলোড করুন:')}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {DOWNLOAD_QUALITIES.map((q) => {
            const isBusy = downloadingQuality === q.value;
            return (
              <button
                key={q.value}
                type="button"
                onClick={() => handleDownloadQuality(q.value)}
                disabled={downloadingQuality !== null}
                className={`inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white transition active:scale-[0.98] disabled:opacity-60 whitespace-nowrap ${
                  q.value === '1080p'
                    ? 'cinema-gold-cta'
                    : q.value === '720p'
                      ? 'cinema-violet-cta'
                      : 'border border-white/15 bg-white/10 hover:bg-white/15'
                }`}
              >
                {isBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <Download className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{q.label}</span>
              </button>
            );
          })}
        </div>

        {onOpenInEditor && (
          <button
            type="button"
            onClick={() => onOpenInEditor(creation)}
            className="inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border border-amber-400/25 bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-amber-100 transition hover:bg-amber-400/10"
          >
            <Scissors className="h-4 w-4 text-amber-300" />
            <span>{t('Open in Video Editor', 'ভিডিও এডিটরে খুলুন')}</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
        <Film className="h-3.5 w-3.5 text-violet-400" />
        <span>
          {t('Saved automatically to your My Creations vault.', 'আপনার "My Creations"-এ স্বয়ংক্রিয়ভাবে সেভ হয়েছে।')}
        </span>
      </div>
    </div>
  );
};
