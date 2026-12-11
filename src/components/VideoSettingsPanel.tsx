import React from 'react';
import { Cpu, Film, Monitor, SlidersHorizontal, Smartphone, Sparkles } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import type {
  AIModelStatus,
  AspectRatioPreset,
  ResolutionPreset,
  VideoRenderSettings,
} from '../types/studio';

interface VideoSettingsPanelProps {
  settings: VideoRenderSettings;
  onChange: (next: VideoRenderSettings) => void;
  models: AIModelStatus[];
  mode?: 'text' | 'image' | 'story' | 'editor';
}

const ASPECT_OPTIONS: Array<{
  value: AspectRatioPreset;
  label: string;
  hintEn: string;
  hintBn: string;
}> = [
  { value: '9:16', label: '9:16', hintEn: 'TikTok · Reels', hintBn: 'টিকটক · রিলস' },
  { value: '16:9', label: '16:9', hintEn: 'Widescreen', hintBn: 'ওয়াইডস্ক্রিন' },
  { value: '1:1', label: '1:1', hintEn: 'Square', hintBn: 'স্কয়ার' },
  { value: '4:5', label: '4:5', hintEn: 'Feed Portrait', hintBn: 'পোর্ট্রেট' },
  { value: 'custom', label: 'Custom', hintEn: 'Custom Ratio', hintBn: 'কাস্টম' },
];

const RESOLUTION_OPTIONS: Array<{ value: ResolutionPreset; label: string; tag?: string }> = [
  { value: '480p', label: '480p' },
  { value: '720p', label: '720p HD' },
  { value: '1080p', label: '1080p Full HD' },
  { value: '2K', label: '2K' },
  { value: '4K', label: '4K Ultra HD' },
];

export const VideoSettingsPanel: React.FC<VideoSettingsPanelProps> = ({
  settings,
  onChange,
  mode = 'text',
}) => {
  const { lang, t } = useLanguage();
  const supportsRealDiffusion = mode === 'text' || mode === 'image';

  return (
    <div className="space-y-5 rounded-3xl studio-glass-elevated p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.08] pb-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/10 border border-amber-400/25">
            <SlidersHorizontal className="h-4 w-4 text-amber-300" />
          </div>
          <h3 className="text-sm font-bold text-white tracking-tight">
            {t('Master Export Deck', 'মাস্টার এক্সপোর্ট সেটিংস')}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => onChange({ ...settings, lowRamMode: !settings.lowRamMode })}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            settings.lowRamMode
              ? 'border-amber-400/50 bg-amber-400/15 text-amber-200 shadow-[0_0_16px_rgba(230,184,92,0.2)]'
              : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5" />
          <span>
            {settings.lowRamMode
              ? t('Low-RAM Mode: On', 'লো-র‍্যাম মোড: চালু')
              : t('Mobile Low-RAM', 'মোবাইল লো-র‍্যাম')}
          </span>
        </button>
      </div>

      {/* Video Generation Engine Selector */}
      {supportsRealDiffusion ? (
        <div className="space-y-2.5">
          <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-200/80">
            <Cpu className="h-3.5 w-3.5 text-amber-300" />
            <span>{t('AI Video Model Selection', 'AI ভিডিও মডেল নির্বাচন')}</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onChange({ ...settings, modelId: 'hf-ltx-video' })}
              className={`rounded-2xl border p-3.5 text-left transition ${
                settings.modelId === 'hf-ltx-video'
                  ? 'border-emerald-400/70 bg-gradient-to-br from-emerald-500/20 to-teal-950/30 text-white shadow-[0_0_24px_-6px_rgba(16,185,129,0.45)]'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold">
                <Sparkles className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>{t('Free AI Video (LTX-Video)', 'ফ্রি AI ভিডিও (LTX-Video)')}</span>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-300/90 leading-snug">
                {t(
                  'Real Hugging Face diffusion AI video clip (2–5s). 100% free, zero token required.',
                  'Hugging Face-এর ফ্রি আসল AI ডিফিউশন ভিডিও (২–৫ সে.)। কোনো টোকেন লাগে না।'
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => onChange({ ...settings, modelId: 'studio-motion-renderer' })}
              className={`rounded-2xl border p-3.5 text-left transition ${
                settings.modelId !== 'hf-ltx-video'
                  ? 'border-violet-400/80 bg-gradient-to-br from-violet-600/25 to-indigo-950/40 text-white shadow-[0_0_24px_-6px_rgba(139,92,246,0.45)]'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold">
                <Film className="h-4 w-4 text-violet-300 shrink-0" />
                <span>{t('Motion & AI Voice Composer', 'মোশন ও AI ভয়েস কম্পোজার')}</span>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-300/90 leading-snug">
                {t(
                  'Animates photos & text with Gemini AI voiceover, subtitles, and music (5–30s).',
                  'ছবি ও লেখায় Gemini AI ভয়েস, সাবটাইটেল ও মিউজিক যুক্ত করে (৫–৩০ সে.)।'
                )}
              </p>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-violet-400/20 bg-violet-500/[0.07] px-3.5 py-2.5 text-xs text-slate-200 leading-relaxed">
          <span className="font-semibold text-amber-300">
            {t('Engine: Studio Motion & AI Voice Composer', 'ইঞ্জিন: স্টুডিও মোশন ও AI ভয়েস কম্পোজার')}
          </span>
          {' — '}
          {t(
            'Combines Gemini screenplay, AI voices, scene artwork/photos, subtitles, and music into downloadable MP4.',
            'Gemini চিত্রনাট্য, AI ভয়েস, দৃশ্যের ছবি, সাবটাইটেল ও মিউজিক একত্র করে পূর্ণাঙ্গ MP4 তৈরি করে।'
          )}
        </div>
      )}

      {/* Aspect Ratio */}
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-300">
          {t('Aspect Ratio', 'ভিডিওর অনুপাত (Aspect Ratio)')}
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {ASPECT_OPTIONS.map((opt) => {
            const active = settings.aspectRatio === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...settings, aspectRatio: opt.value })}
                className={`min-h-[50px] rounded-xl border px-3 py-2 text-left transition ${
                  active
                    ? 'border-amber-400/75 bg-gradient-to-br from-amber-400/15 to-violet-600/25 text-white shadow-[0_0_20px_-8px_rgba(230,184,92,0.55)]'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                }`}
              >
                <div className="text-xs font-bold font-mono-tabular">{opt.label}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {lang === 'bn' ? opt.hintBn : opt.hintEn}
                </div>
              </button>
            );
          })}
        </div>

        {settings.aspectRatio === 'custom' && (
          <div className="mt-3 flex items-center gap-3">
            <div className="flex-1">
              <label className="block text-[11px] text-slate-400 mb-1">
                {t('Width Ratio', 'প্রস্থের অনুপাত')}
              </label>
              <input
                type="number"
                min={1}
                max={32}
                value={settings.customWidthRatio}
                onChange={(e) =>
                  onChange({ ...settings, customWidthRatio: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-white font-mono-tabular focus:border-amber-400 focus:outline-none"
              />
            </div>
            <span className="pt-5 text-amber-300 font-bold">:</span>
            <div className="flex-1">
              <label className="block text-[11px] text-slate-400 mb-1">
                {t('Height Ratio', 'উচ্চতার অনুপাত')}
              </label>
              <input
                type="number"
                min={1}
                max={32}
                value={settings.customHeightRatio}
                onChange={(e) =>
                  onChange({ ...settings, customHeightRatio: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-white font-mono-tabular focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* Resolution */}
      <div>
        <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
          <Monitor className="h-3.5 w-3.5 text-blue-400" />
          <span>{t('Video Quality', 'ভিডিও কোয়ালিটি')}</span>
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {RESOLUTION_OPTIONS.map((resOpt) => {
            const active = settings.resolution === resOpt.value;
            return (
              <button
                key={resOpt.value}
                type="button"
                onClick={() => onChange({ ...settings, resolution: resOpt.value })}
                className={`min-h-[44px] rounded-xl border px-2.5 py-2 text-xs font-bold transition whitespace-nowrap ${
                  active
                    ? 'border-blue-400/80 bg-gradient-to-br from-blue-600/30 to-violet-600/25 text-white shadow-[0_0_18px_-6px_rgba(59,130,246,0.5)]'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                }`}
              >
                {resOpt.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 text-[11px] text-slate-400">
          {t(
            'Export ready in 480p, 720p HD, and 1080p Full HD MP4 after rendering.',
            'ভিডিও তৈরি হলে 480p, 720p HD এবং 1080p Full HD — সব কোয়ালিটিতে MP4 ডাউনলোড করতে পারবেন।'
          )}
        </p>
      </div>
    </div>
  );
};
