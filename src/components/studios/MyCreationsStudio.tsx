import React, { useMemo, useState } from 'react';
import { Calendar, Download, Film, FolderOpen, Loader2, Play, Scissors, Trash2 } from 'lucide-react';
import { deleteCreation } from '../../lib/db';
import { useLanguage } from '../../lib/i18n';
import { convertBlobToMp4IfPossible, triggerBlobDownload } from '../../lib/videoRenderer';
import type { ResolutionPreset, SavedCreation } from '../../types/studio';

interface MyCreationsStudioProps {
  creations: SavedCreation[];
  onCreationsChanged: () => void;
  onOpenInEditor: (creation: SavedCreation) => void;
}

const DOWNLOAD_QUALITIES: Array<{ value: ResolutionPreset; label: string }> = [
  { value: '480p', label: '480p' },
  { value: '720p', label: '720p HD' },
  { value: '1080p', label: '1080p Full HD' },
];

export const MyCreationsStudio: React.FC<MyCreationsStudioProps> = ({
  creations,
  onCreationsChanged,
  onOpenInEditor,
}) => {
  const { lang, t } = useLanguage();
  const [filter, setFilter] = useState<'all' | 'video' | 'movie' | 'image'>('all');
  const [activePreview, setActivePreview] = useState<{ creation: SavedCreation; url: string } | null>(
    null
  );
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'all') return creations;
    return creations.filter((c) => c.type === filter);
  }, [creations, filter]);

  const handleOpenPreview = (creation: SavedCreation) => {
    if (activePreview) {
      URL.revokeObjectURL(activePreview.url);
    }
    const url = URL.createObjectURL(creation.blob);
    setActivePreview({ creation, url });
  };

  const handleDownload = async (creation: SavedCreation, quality?: ResolutionPreset) => {
    const key = `${creation.id}-${quality || 'img'}`;
    setBusyKey(key);
    setStatusMsg(null);
    try {
      if (creation.type === 'image') {
        triggerBlobDownload(creation.blob, `${creation.title || 'image'}.png`);
        return;
      }
      const chosen = quality ?? '720p';
      const { blob, ext } = await convertBlobToMp4IfPossible(
        creation.blob,
        (msg) => setStatusMsg(msg),
        chosen,
        lang
      );
      const safe = creation.title.replace(/[^\w\u0980-\u09FF-]+/g, '_').slice(0, 40) || 'video';
      triggerBlobDownload(blob, `${safe}-${chosen}.${ext}`);
      setStatusMsg(
        ext === 'mp4'
          ? t(`${chosen} MP4 downloaded!`, `${chosen} MP4 ডাউনলোড সম্পন্ন!`)
          : t(`${chosen} downloaded as WebM.`, `${chosen} WebM হিসেবে ডাউনলোড হয়েছে।`)
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (activePreview?.creation.id === id) {
      URL.revokeObjectURL(activePreview.url);
      setActivePreview(null);
    }
    await deleteCreation(id);
    onCreationsChanged();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl studio-glass-elevated p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-amber-300">
            <Film className="h-3.5 w-3.5" />
            <span>{t('Private Screening Vault', 'আপনার প্রাইভেট ফিল্ম আর্কাইভ')}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {t('My Creations', 'My Creations — আমার তৈরি কাজ')}
          </h2>
          <p className="text-sm text-slate-300">
            {t(
              'Watch offline and download any saved video or movie in 480p, 720p HD, or 1080p Full HD.',
              'অফলাইনে দেখুন এবং যেকোনো ভিডিও বা সিনেমা 480p, 720p HD বা 1080p Full HD-তে ডাউনলোড করুন।'
            )}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-2xl bg-black/50 p-1.5 border border-white/12">
          {[
            { id: 'all', label: t('All', 'সব') },
            { id: 'video', label: t('Videos', 'ভিডিও') },
            { id: 'movie', label: t('Movies', 'সিনেমা') },
            { id: 'image', label: t('Images', 'ছবি') },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as 'all' | 'video' | 'movie' | 'image')}
              className={`min-h-[40px] rounded-xl px-3.5 text-xs font-bold transition ${
                filter === tab.id
                  ? 'bg-gradient-to-r from-amber-400/25 via-violet-600 to-indigo-600 text-white shadow-[0_0_16px_rgba(139,92,246,0.35)]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs text-amber-100">
          {statusMsg}
        </div>
      )}

      {/* Screening Room Preview Player */}
      {activePreview && (
        <div className="cinema-frame-corners rounded-3xl studio-glass-elevated p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                {t('Now Screening', 'এখন চলছে')}
              </div>
              <h3 className="text-lg font-bold text-white">{activePreview.creation.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(activePreview.url);
                setActivePreview(null);
              }}
              className="min-h-[40px] rounded-xl border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              {t('Close Player', 'প্লেয়ার বন্ধ করুন')}
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-amber-400/20 bg-black flex justify-center">
            {activePreview.creation.type === 'image' ? (
              <img
                src={activePreview.url}
                alt={activePreview.creation.title}
                referrerPolicy="no-referrer"
                className="max-h-[420px] w-auto object-contain"
              />
            ) : (
              <video
                src={activePreview.url}
                controls
                autoPlay
                playsInline
                className="max-h-[420px] w-auto max-w-full"
              />
            )}
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-3xl studio-glass p-12 text-center space-y-3">
          <FolderOpen className="h-11 w-11 text-amber-300/60 mx-auto" />
          <div className="text-base font-bold text-white">
            {t('No saved creations yet', 'এখনো কোনো কাজ সংরক্ষিত নেই')}
          </div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {t(
              'Any video or movie you generate in any studio will be automatically archived here.',
              'যেকোনো স্টুডিও থেকে ভিডিও বা সিনেমা তৈরি করলে সেটি এখানে স্বয়ংক্রিয়ভাবে সেভ হবে।'
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const dateStr = new Date(item.createdAt).toLocaleDateString(
              lang === 'bn' ? 'bn-BD' : 'en-US',
              {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }
            );
            return (
              <div
                key={item.id}
                className="studio-card-3d rounded-3xl studio-glass overflow-hidden flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={() => handleOpenPreview(item)}
                  className="relative h-48 w-full bg-[#090616] overflow-hidden text-left group"
                >
                  {item.thumbnailDataUrl ? (
                    <img
                      src={item.thumbnailDataUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-900/40 to-blue-900/40">
                      <Film className="h-10 w-10 text-amber-300" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-400/90 text-black shadow-xl">
                      <Play className="h-5 w-5 fill-current ml-0.5" />
                    </span>
                  </div>
                  <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center justify-between text-[11px] text-slate-200 font-mono-tabular">
                    <span>
                      {item.aspectRatio} · {item.resolution}
                    </span>
                    <span className="text-amber-300 font-bold">{Math.round(item.durationSec)}s</span>
                  </div>
                </button>

                <div className="p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-white truncate">{item.title}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                      <span>{item.studio}</span>
                      <span>·</span>
                      <span
                        className={
                          item.engineMode === 'real-ai-model' ? 'text-emerald-300' : 'text-amber-300'
                        }
                      >
                        {item.engineMode === 'real-ai-model'
                          ? t('Real AI Video', 'আসল AI ভিডিও')
                          : t('Motion Composer', 'মোশন কম্পোজার')}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {dateStr}
                      </span>
                    </div>
                  </div>

                  {item.type === 'image' ? (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleDownload(item)}
                        disabled={busyKey !== null}
                        className="cinema-gold-cta inline-flex flex-1 min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{t('Download', 'ডাউনলোড')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                        aria-label={t('Delete creation', 'ডিলিট করুন')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-3 gap-1.5">
                        {DOWNLOAD_QUALITIES.map((q) => {
                          const isBusy = busyKey === `${item.id}-${q.value}`;
                          return (
                            <button
                              key={q.value}
                              type="button"
                              onClick={() => handleDownload(item, q.value)}
                              disabled={busyKey !== null}
                              className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-bold text-white transition disabled:opacity-60 whitespace-nowrap ${
                                q.value === '1080p'
                                  ? 'cinema-gold-cta'
                                  : q.value === '720p'
                                    ? 'cinema-violet-cta'
                                    : 'border border-white/15 bg-white/10 hover:bg-white/15'
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                              ) : (
                                <Download className="h-3 w-3 shrink-0" />
                              )}
                              <span>{q.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenInEditor(item)}
                          className="inline-flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/20 bg-white/5 px-3 text-xs font-semibold text-amber-100 hover:bg-amber-400/10"
                        >
                          <Scissors className="h-3.5 w-3.5 text-amber-300" />
                          <span>{t('Edit', 'এডিট')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                          aria-label={t('Delete creation', 'ডিলিট করুন')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
