import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Film,
  FolderPlus,
  Loader2,
  Mic,
  Music,
  Play,
  Scissors,
  Sliders,
  Square,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { generateTtsApi } from '../../lib/api';
import { saveCreation } from '../../lib/db';
import { useLanguage } from '../../lib/i18n';
import { validateAudioFile, validateVideoFile } from '../../lib/validators';
import { getPixelDimensions, renderEditorTimeline } from '../../lib/videoRenderer';
import type {
  AIModelStatus,
  EditorClip,
  MusicMood,
  SavedCreation,
  TransitionType,
  VideoRenderSettings,
} from '../../types/studio';
import { VideoResultCard } from '../VideoResultCard';
import { VideoSettingsPanel } from '../VideoSettingsPanel';

interface VideoEditorStudioProps {
  settings: VideoRenderSettings;
  onSettingsChange: (s: VideoRenderSettings) => void;
  models: AIModelStatus[];
  creations: SavedCreation[];
  initialCreation?: SavedCreation | null;
  onCreationSaved: (creation: SavedCreation) => void;
}

type EditorTab = 'timeline' | 'audio' | 'text';

export const VideoEditorStudio: React.FC<VideoEditorStudioProps> = ({
  settings,
  onSettingsChange,
  models,
  creations,
  initialCreation,
  onCreationSaved,
}) => {
  const { lang, t } = useLanguage();
  const [clips, setClips] = useState<EditorClip[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<EditorTab>('timeline');

  const [musicMood, setMusicMood] = useState<MusicMood>('cinematic');
  const [customMusicFile, setCustomMusicFile] = useState<File | null>(null);

  const [voiceText, setVoiceText] = useState('');
  const [voiceAudioUrl, setVoiceAudioUrl] = useState<string | null>(null);
  const [recordingMic, setRecordingMic] = useState(false);
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const [loadingTts, setLoadingTts] = useState(false);

  const [overlayText, setOverlayText] = useState('');
  const [overlayPosition, setOverlayPosition] = useState<'top' | 'center' | 'bottom'>('bottom');
  const [previewClipUrl, setPreviewClipUrl] = useState<string | null>(null);

  const [progress, setProgress] = useState<{ pct: number; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SavedCreation | null>(null);

  const addBlobAsClip = (name: string, blob: Blob, thumbnailDataUrl?: string) => {
    const url = URL.createObjectURL(blob);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.src = url;
    probe.onloadedmetadata = () => {
      const dur = Number.isFinite(probe.duration) && probe.duration > 0 ? probe.duration : 6;
      const newClip: EditorClip = {
        id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        blob,
        url,
        durationSec: Math.round(dur * 10) / 10,
        trimStartSec: 0,
        trimEndSec: Math.round(dur * 10) / 10,
        transition: 'fade',
        thumbnailDataUrl,
      };
      setClips((prev) => [...prev, newClip]);
      setSelectedClipId(newClip.id);
      setPreviewClipUrl(url);
    };
  };

  useEffect(() => {
    if (initialCreation && (initialCreation.type === 'video' || initialCreation.type === 'movie')) {
      addBlobAsClip(initialCreation.title, initialCreation.blob, initialCreation.thumbnailDataUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCreation?.id]);

  const handleUploadVideos = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const files = Array.from(e.target.files ?? []);
    for (const f of files) {
      const errMsg = validateVideoFile(f, lang);
      if (errMsg) {
        setError(errMsg);
        continue;
      }
      addBlobAsClip(f.name, f);
    }
    e.target.value = '';
  };

  const handleUploadMusic = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const errMsg = validateAudioFile(file, lang);
    if (errMsg) {
      setError(errMsg);
      return;
    }
    setCustomMusicFile(file);
    e.target.value = '';
  };

  const handleGenerateAiVoice = async () => {
    setError(null);
    if (!voiceText.trim()) {
      setError(t('Please enter dialogue for the voiceover.', 'ভয়েসওভারের জন্য সংলাপ লিখুন।'));
      return;
    }
    setLoadingTts(true);
    try {
      const res = await generateTtsApi({ text: voiceText.trim(), voiceName: 'Kore' });
      setVoiceAudioUrl(res.audioDataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Could not generate AI voice.', 'ভয়েস তৈরি করা যায়নি।'));
    } finally {
      setLoadingTts(false);
    }
  };

  const handleToggleMic = async () => {
    setError(null);
    if (recordingMic && micRecorderRef.current) {
      micRecorderRef.current.stop();
      setRecordingMic(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => setVoiceAudioUrl(String(reader.result || ''));
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((tr) => tr.stop());
      };
      micRecorderRef.current = recorder;
      recorder.start();
      setRecordingMic(true);
    } catch {
      setError(
        t(
          'Microphone access denied. Please check your browser permissions.',
          'মাইক্রোফোন অ্যাক্সেস পাওয়া যায়নি। ব্রাউজার পারমিশন চেক করুন।'
        )
      );
    }
  };

  const moveClip = (idx: number, dir: -1 | 1) => {
    setClips((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleExportVideo = async () => {
    setError(null);
    if (clips.length === 0) {
      setError(
        t('Add at least 1 video clip to export.', 'এক্সপোর্ট করার জন্য কমপক্ষে ১টি ভিডিও ক্লিপ যুক্ত করুন।')
      );
      return;
    }
    try {
      setProgress({
        pct: 5,
        label: t('Combining video clips...', 'ভিডিও ক্লিপগুলো একত্রিত হচ্ছে...'),
      });
      const { width, height } = getPixelDimensions(
        settings.aspectRatio,
        settings.resolution,
        settings.customWidthRatio,
        settings.customHeightRatio,
        settings.lowRamMode
      );

      const rendered = await renderEditorTimeline({
        clips,
        width,
        height,
        musicMood,
        customMusicFile,
        voiceoverAudioDataUrl: voiceAudioUrl,
        overlayText,
        overlayPosition,
        lang,
        onProgress: (pct, label) => setProgress({ pct, label }),
      });

      const creation: SavedCreation = {
        id: `edit-${Date.now()}`,
        title:
          overlayText.trim().slice(0, 32) ||
          t(`Edited Movie (${clips.length} clips)`, `এডিট করা ভিডিও (${clips.length} ক্লিপ)`),
        type: 'video',
        studio: 'Video Editor',
        prompt: overlayText.trim() || 'Multi-clip timeline export',
        aspectRatio:
          settings.aspectRatio === 'custom'
            ? `${settings.customWidthRatio}:${settings.customHeightRatio}`
            : settings.aspectRatio,
        resolution: settings.resolution,
        durationSec: rendered.totalDurationSec,
        engineMode: 'studio-motion-renderer',
        modelName: 'Mobile Video Editor',
        mimeType: rendered.mimeType,
        blob: rendered.blob,
        thumbnailDataUrl: rendered.thumbnailDataUrl,
        createdAt: Date.now(),
      };

      await saveCreation(creation);
      onCreationSaved(creation);
      setResult(creation);
      setProgress(null);
    } catch (err) {
      setProgress(null);
      setError(err instanceof Error ? err.message : t('Could not export video.', 'ভিডিও এক্সপোর্ট করা যায়নি।'));
    }
  };

  const savedVideos = creations.filter((c) => c.type === 'video' || c.type === 'movie');
  const activeClip = clips.find((c) => c.id === selectedClipId) ?? clips[0] ?? null;
  const activeClipIdx = activeClip ? clips.findIndex((c) => c.id === activeClip.id) : -1;
  const totalTimelineSec = clips.reduce(
    (sum, c) => sum + Math.max(0.5, c.trimEndSec - c.trimStartSec),
    0
  );

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="rounded-3xl studio-glass-elevated p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-amber-300">
            <Scissors className="h-3.5 w-3.5" />
            <span>{t('Post-Production Timeline Deck', 'পোস্ট-প্রোডাকশন টাইমলাইন এডিটর')}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {t('Hollywood Mobile Video Editor', 'Video Editor — মোবাইল ভিডিও এডিটর')}
          </h2>
          <p className="text-sm text-slate-300 max-w-2xl">
            {t(
              'Merge clips, trim frame ranges, apply cinema transitions, mix music or voiceovers, burn subtitles, and export in 480p, 720p HD, or 1080p Full HD.',
              'ক্লিপ জোড়া দিন, ট্রিম করুন, ট্রানজিশন ও মিউজিক/ভয়েস যুক্ত করুন, সাবটাইটেল বসান এবং 480p, 720p HD বা 1080p Full HD-তে এক্সপোর্ট করুন।'
            )}
          </p>
        </div>

        <div className="text-right font-mono-tabular">
          <div className="text-xs text-slate-400">{t('Timeline Total', 'মোট টাইমলাইন')}</div>
          <div className="text-xl font-extrabold text-amber-300">
            {Math.round(totalTimelineSec * 10) / 10}s · {clips.length}{' '}
            {t('clips', 'ক্লিপ')}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          {/* Screening Room Monitor + Visual Track */}
          <div className="cinema-frame-corners rounded-3xl studio-glass-elevated p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-200/90">
                {t('Screening Monitor', 'ভিডিও প্রিভিউ মনিটর')}
              </span>
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/12 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-400/20 transition">
                <Upload className="h-3.5 w-3.5 text-amber-300" />
                <span>{t('Add Clips from Device', 'ডিভাইস থেকে ক্লিপ নিন')}</span>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  multiple
                  onChange={handleUploadVideos}
                  className="hidden"
                />
              </label>
            </div>

            {previewClipUrl ? (
              <div className="overflow-hidden rounded-2xl border border-white/15 bg-black flex justify-center shadow-[0_12px_32px_rgba(0,0,0,0.85)]">
                <video
                  src={previewClipUrl}
                  controls
                  playsInline
                  className="max-h-64 sm:max-h-72 w-auto max-w-full"
                />
              </div>
            ) : (
              <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/45 text-center p-6">
                <Film className="h-9 w-9 text-violet-400/80 mb-2" />
                <div className="text-sm font-semibold text-white">
                  {t('Timeline Monitor Empty', 'টাইমলাইনে এখনো ক্লিপ নেই')}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {t(
                    'Upload clips above or tap a saved creation below to start editing.',
                    'উপরে থেকে ক্লিপ আপলোড করুন অথবা নিচের সেভ করা প্রজেক্ট থেকে যোগ করুন।'
                  )}
                </p>
              </div>
            )}

            {savedVideos.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <FolderPlus className="h-3.5 w-3.5 text-blue-400" />
                  <span>{t('Quick-add from My Creations:', 'My Creations থেকে ক্লিপ যোগ করুন:')}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {savedVideos.slice(0, 6).map((sv) => (
                    <button
                      key={sv.id}
                      type="button"
                      onClick={() => addBlobAsClip(sv.title, sv.blob, sv.thumbnailDataUrl)}
                      className="min-h-[36px] rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1 text-xs font-medium text-slate-200 hover:border-amber-400/40 hover:bg-white/10 transition"
                    >
                      + {sv.title.slice(0, 20)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Horizontal Mobile Timeline Track */}
            {clips.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="font-semibold">
                    {t('Timeline Track (Tap a clip to trim)', 'টাইমলাইন ট্র্যাক (এডিট করতে ট্যাপ করুন)')}
                  </span>
                  <span className="font-mono-tabular text-amber-300">
                    {Math.round(totalTimelineSec * 10) / 10}s
                  </span>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-2">
                  {clips.map((clip, idx) => {
                    const isSelected = activeClip?.id === clip.id;
                    const dur = Math.max(0.5, Math.round((clip.trimEndSec - clip.trimStartSec) * 10) / 10);
                    return (
                      <React.Fragment key={clip.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedClipId(clip.id);
                            setPreviewClipUrl(clip.url);
                          }}
                          className={`group shrink-0 min-w-[136px] max-w-[165px] rounded-xl border p-2 text-left transition ${
                            isSelected
                              ? 'border-amber-400 bg-gradient-to-br from-amber-400/20 to-violet-600/30 shadow-[0_0_20px_-6px_rgba(230,184,92,0.55)]'
                              : 'border-white/12 bg-black/50 hover:bg-white/[0.07]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                            <span className="font-bold text-amber-300">#{idx + 1}</span>
                            <span className="text-slate-300">{dur}s</span>
                          </div>
                          <div className="mt-1 truncate text-xs font-semibold text-white">
                            {clip.name}
                          </div>
                          <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
                            <Play className="h-2.5 w-2.5 text-violet-300" />
                            <span>
                              {clip.trimStartSec}s – {clip.trimEndSec}s
                            </span>
                          </div>
                        </button>
                        {idx < clips.length - 1 && (
                          <span className="shrink-0 text-[10px] uppercase tracking-wider text-violet-300/80 font-mono-tabular">
                            {clip.transition}
                          </span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Mobile Inspector Tabs */}
          <div className="rounded-3xl studio-glass p-5 space-y-4">
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-black/45 p-1.5 border border-white/10">
              {[
                { id: 'timeline' as EditorTab, icon: Sliders, en: 'Trim & Merge', bn: 'ট্রিম ও ক্লিপ' },
                { id: 'audio' as EditorTab, icon: Music, en: 'Audio & Voice', bn: 'অডিও ও ভয়েস' },
                { id: 'text' as EditorTab, icon: Type, en: 'Subtitles', bn: 'টেক্সট ও সাবটাইটেল' },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold transition ${
                      active
                        ? 'bg-gradient-to-r from-violet-600/80 to-indigo-600/80 text-white shadow-[0_0_16px_rgba(139,92,246,0.4)]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{lang === 'bn' ? tab.bn : tab.en}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab 1: Active Clip Trim & Order */}
            {activeTab === 'timeline' && (
              <div className="space-y-4">
                {activeClip ? (
                  <div className="rounded-2xl border border-white/12 bg-black/40 p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold text-amber-300">
                          {t(`Editing Clip #${activeClipIdx + 1}`, `ক্লিপ #${activeClipIdx + 1} এডিট হচ্ছে`)}
                        </div>
                        <div className="text-sm font-bold text-white truncate max-w-[230px]">
                          {activeClip.name}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveClip(activeClipIdx, -1)}
                          disabled={activeClipIdx <= 0}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 disabled:opacity-30"
                          aria-label={t('Move earlier', 'আগে নিন')}
                        >
                          <ArrowLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveClip(activeClipIdx, 1)}
                          disabled={activeClipIdx >= clips.length - 1}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 disabled:opacity-30"
                          aria-label={t('Move later', 'পরে নিন')}
                        >
                          <ArrowRight className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const remaining = clips.filter((c) => c.id !== activeClip.id);
                            setClips(remaining);
                            setSelectedClipId(remaining[0]?.id ?? null);
                            setPreviewClipUrl(remaining[0]?.url ?? null);
                          }}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                          aria-label={t('Remove clip', 'ক্লিপ মুছুন')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="text-slate-300 font-mono-tabular block mb-1">
                          {t(`Trim Start: ${activeClip.trimStartSec}s`, `শুরু: ${activeClip.trimStartSec}s`)}
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(0.5, activeClip.trimEndSec - 0.5)}
                          step={0.5}
                          value={activeClip.trimStartSec}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setClips((prev) =>
                              prev.map((c) =>
                                c.id === activeClip.id ? { ...c, trimStartSec: val } : c
                              )
                            );
                          }}
                          className="w-full accent-amber-400"
                        />
                      </div>

                      <div>
                        <label className="text-slate-300 font-mono-tabular block mb-1">
                          {t(`Trim End: ${activeClip.trimEndSec}s`, `শেষ: ${activeClip.trimEndSec}s`)}
                        </label>
                        <input
                          type="range"
                          min={Math.min(activeClip.durationSec, activeClip.trimStartSec + 0.5)}
                          max={activeClip.durationSec}
                          step={0.5}
                          value={activeClip.trimEndSec}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setClips((prev) =>
                              prev.map((c) =>
                                c.id === activeClip.id ? { ...c, trimEndSec: val } : c
                              )
                            );
                          }}
                          className="w-full accent-violet-400"
                        />
                      </div>

                      <div>
                        <label className="text-slate-300 block mb-1">
                          {t('Transition Effect', 'ট্রানজিশন ইফেক্ট')}
                        </label>
                        <select
                          value={activeClip.transition}
                          onChange={(e) => {
                            const val = e.target.value as TransitionType;
                            setClips((prev) =>
                              prev.map((c) =>
                                c.id === activeClip.id ? { ...c, transition: val } : c
                              )
                            );
                          }}
                          className="w-full min-h-[40px] rounded-xl border border-white/15 bg-[#0c081a] px-2.5 text-xs text-white"
                        >
                          <option value="fade">Fade</option>
                          <option value="slide">Slide</option>
                          <option value="flash">Flash</option>
                          <option value="cut">{t('Cut (Direct)', 'Cut (সরাসরি)')}</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-2">
                    {t(
                      'Add at least one video clip above to adjust trim boundaries, reorder clips, or set transitions.',
                      'ট্রিম ও ট্রানজিশন সেট করতে উপরে অন্তত একটি ভিডিও ক্লিপ যোগ করুন।'
                    )}
                  </p>
                )}
              </div>
            )}

            {/* Tab 2: Music & Voiceover */}
            {activeTab === 'audio' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                      <Music className="h-3.5 w-3.5 text-amber-300" />
                      <span>{t('Background Score', 'ব্যাকগ্রাউন্ড মিউজিক')}</span>
                    </label>
                    <select
                      value={musicMood}
                      onChange={(e) => setMusicMood(e.target.value as MusicMood)}
                      className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0c081a] px-3 text-xs text-white"
                    >
                      <option value="cinematic">{t('Cinematic Orchestra', 'সিনেমাটিক মিউজিক')}</option>
                      <option value="emotional">{t('Drama / Emotional', 'ড্রামা মিউজিক')}</option>
                      <option value="comedy">{t('Comedy / Playful', 'কমেডি মিউজিক')}</option>
                      <option value="action">{t('Action / Tension', 'অ্যাকশন মিউজিক')}</option>
                      <option value="none">{t('No Music', 'মিউজিক ছাড়া')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      {t('Custom MP3/WAV Audio', 'নিজস্ব MP3/WAV গান যুক্ত করুন')}
                    </label>
                    <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 text-xs text-slate-200 hover:bg-white/10">
                      <Upload className="h-3.5 w-3.5 text-blue-400" />
                      <span className="truncate">
                        {customMusicFile ? customMusicFile.name : t('Choose Audio File', 'অডিও ফাইল বেছে নিন')}
                      </span>
                      <input
                        type="file"
                        accept="audio/*"
                        onChange={handleUploadMusic}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-white/10">
                  <label className="block text-xs font-medium text-slate-300">
                    {t(
                      'Voiceover (Gemini AI Voice or Mic Recording)',
                      'ভয়েসওভার (AI ভয়েস অথবা মাইক রেকর্ড)'
                    )}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={voiceText}
                      onChange={(e) => setVoiceText(e.target.value)}
                      placeholder={t('Enter narration text for AI voice...', 'AI ভয়েসের জন্য কথা লিখুন...')}
                      className="flex-1 min-w-[180px] min-h-[44px] rounded-xl border border-white/15 bg-black/50 px-3 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={handleGenerateAiVoice}
                      disabled={loadingTts}
                      className="min-h-[44px] rounded-xl bg-violet-600/35 border border-violet-400/45 px-3.5 text-xs font-semibold text-white hover:bg-violet-600/50"
                    >
                      {loadingTts ? t('Generating...', 'তৈরি হচ্ছে...') : t('AI Voice', 'AI ভয়েস')}
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleMic}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold ${
                        recordingMic
                          ? 'border-rose-400 bg-rose-600/30 text-rose-100'
                          : 'border-white/15 bg-white/5 text-slate-200'
                      }`}
                    >
                      {recordingMic ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                      <span>
                        {recordingMic ? t('Stop', 'থামুন') : t('Record Voice', 'ভয়েস রেকর্ড')}
                      </span>
                    </button>
                  </div>
                  {voiceAudioUrl && <audio src={voiceAudioUrl} controls className="w-full h-9 mt-1" />}
                </div>
              </div>
            )}

            {/* Tab 3: Text & Subtitles */}
            {activeTab === 'text' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    {t('Text & Subtitle Overlay', 'টেক্সট ও সাবটাইটেল ওভারলে')}
                  </label>
                  <input
                    type="text"
                    value={overlayText}
                    onChange={(e) => setOverlayText(e.target.value)}
                    placeholder={t(
                      'Title or subtitle to display on the video...',
                      'ভিডিওর উপর দেখানোর জন্য বাংলা বা ইংরেজি টেক্সট...'
                    )}
                    className="w-full min-h-[44px] rounded-xl border border-white/15 bg-black/50 px-3 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    {t('Screen Position', 'পর্দায় অবস্থান')}
                  </label>
                  <select
                    value={overlayPosition}
                    onChange={(e) => setOverlayPosition(e.target.value as 'top' | 'center' | 'bottom')}
                    className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0c081a] px-3 text-xs text-white"
                  >
                    <option value="bottom">{t('Bottom (Subtitle)', 'নিচে (সাবটাইটেল)')}</option>
                    <option value="center">{t('Center', 'মাঝখানে')}</option>
                    <option value="top">{t('Top (Title)', 'উপরে (টাইটেল)')}</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <VideoSettingsPanel
            settings={settings}
            onChange={onSettingsChange}
            models={models}
            mode="editor"
          />

          {error && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {progress && (
            <div className="rounded-2xl studio-glass-elevated p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-amber-200">
                <span className="flex items-center gap-2 font-medium">
                  <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                  {progress.label}
                </span>
                <span className="font-mono-tabular font-bold">{progress.pct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-violet-500 to-blue-500 transition-all"
                  style={{ width: `${progress.pct}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleExportVideo}
            disabled={Boolean(progress)}
            className="cinema-gold-cta flex w-full min-h-[54px] items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-sm font-bold text-white transition active:scale-[0.99] disabled:opacity-60"
          >
            {progress ? <Loader2 className="h-5 w-5 animate-spin" /> : <Scissors className="h-5 w-5" />}
            <span>
              {progress
                ? t('Exporting Master Video...', 'ভিডিও এক্সপোর্ট হচ্ছে...')
                : t('Render & Export Video', 'ভিডিও রেন্ডার ও সেভ করুন')}
            </span>
          </button>

          {result && <VideoResultCard creation={result} />}
        </div>
      </div>
    </div>
  );
};
