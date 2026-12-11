import React, { useEffect, useState } from 'react';
import { Clapperboard, Lightbulb, Loader2, Sparkles, Wand2 } from 'lucide-react';
import {
  enhancePromptApi,
  generateExternalAiVideoApi,
  generateTtsApi,
  getPromptSuggestionsApi,
} from '../../lib/api';
import { saveCreation } from '../../lib/db';
import { useLanguage } from '../../lib/i18n';
import {
  base64ToBlob,
  extractVideoThumbnailAndDuration,
  getPixelDimensions,
  renderStoryboardToVideo,
} from '../../lib/videoRenderer';
import type {
  AIModelStatus,
  CameraMovement,
  MusicMood,
  SavedCreation,
  VideoRenderSettings,
} from '../../types/studio';
import { VideoResultCard } from '../VideoResultCard';
import { VideoSettingsPanel } from '../VideoSettingsPanel';

interface TextToVideoStudioProps {
  settings: VideoRenderSettings;
  onSettingsChange: (s: VideoRenderSettings) => void;
  models: AIModelStatus[];
  onCreationSaved: (creation: SavedCreation) => void;
  onOpenInEditor: (creation: SavedCreation) => void;
  initialPrompt?: string;
}

const VIDEO_STYLES = [
  { value: 'Cinematic Film', en: 'Cinematic Film', bn: 'সিনেমাটিক ফিল্ম' },
  { value: 'Realistic Drama', en: 'Realistic Drama', bn: 'বাস্তবসম্মত নাটক' },
  { value: '3D Animated Movie', en: '3D Animated Movie', bn: '৩ডি অ্যানিমেটেড মুভি' },
  { value: 'Anime / Cartoon', en: 'Anime / Cartoon', bn: 'অ্যানিমে / কার্টুন' },
  { value: 'Documentary', en: 'Documentary', bn: 'ডকুমেন্টারি' },
  { value: 'Aerial Nature', en: 'Aerial Nature', bn: 'প্রকৃতি ও ড্রোন দৃশ্য' },
];

const CAMERA_ANGLES = [
  { value: 'Wide Angle Cinematic Shot', en: 'Wide Angle Cinematic Shot', bn: 'ওয়াইড অ্যাঙ্গেল সিনেমাটিক শট' },
  { value: 'Close-Up Emotional Shot', en: 'Close-Up Emotional Shot', bn: 'ক্লোজ-আপ ইমোশনাল শট' },
  { value: 'Drone Aerial Fly-Over', en: 'Drone Aerial Fly-Over', bn: 'ড্রোন এরিয়াল ফ্লাই-ওভার' },
  { value: 'Dynamic Tracking Shot', en: 'Dynamic Tracking Shot', bn: 'ডায়নামিক ট্র্যাকিং শট' },
  { value: 'Low Angle Hero Shot', en: 'Low Angle Hero Shot', bn: 'লো অ্যাঙ্গেল হিরো শট' },
];

export const TextToVideoStudio: React.FC<TextToVideoStudioProps> = ({
  settings,
  onSettingsChange,
  models,
  onCreationSaved,
  onOpenInEditor,
  initialPrompt,
}) => {
  const { lang, t } = useLanguage();
  const [prompt, setPrompt] = useState(initialPrompt ?? '');
  const [enhancedEn, setEnhancedEn] = useState('');
  const [negativePrompt, setNegativePrompt] = useState(
    'blurry, distorted face, low quality, watermark, extra limbs'
  );
  const [style, setStyle] = useState(VIDEO_STYLES[0].value);
  const [cameraAngle, setCameraAngle] = useState(CAMERA_ANGLES[0].value);
  const [durationSec, setDurationSec] = useState(10);
  const [includeVoice, setIncludeVoice] = useState(true);
  const [musicMood, setMusicMood] = useState<MusicMood>('cinematic');
  const [cameraMovement, setCameraMovement] = useState<CameraMovement>('ken-burns');

  const [suggestions, setSuggestions] = useState<
    Array<{ titleBn: string; promptBn: string; promptEn: string }>
  >([]);
  const [loadingAi, setLoadingAi] = useState<'enhance' | 'suggest' | null>(null);
  const [progress, setProgress] = useState<{ pct: number; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SavedCreation | null>(null);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setPrompt(initialPrompt);
    }
  }, [initialPrompt]);

  const isRealAiMode = settings.modelId === 'hf-ltx-video';

  const handleLoadSuggestions = async () => {
    setError(null);
    setLoadingAi('suggest');
    try {
      const res = await getPromptSuggestionsApi(`Text to Video - ${style}`, lang);
      setSuggestions(res.suggestions ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Failed to load prompt suggestions.', 'প্রম্পট সাজেশন লোড করা যায়নি।')
      );
    } finally {
      setLoadingAi(null);
    }
  };

  const handleEnhancePrompt = async () => {
    setError(null);
    if (!prompt.trim()) {
      setError(
        t(
          'Enter a short idea first, then tap AI Prompt Enhancer.',
          'প্রথমে একটি ছোট ধারণা লিখুন, তারপর AI Prompt Enhancer চাপুন।'
        )
      );
      return;
    }
    setLoadingAi('enhance');
    try {
      const res = await enhancePromptApi({
        prompt: prompt.trim(),
        style,
        cameraAngle,
        studioType: 'Text to Video',
        lang,
      });
      if (res.enhancedPromptBn) setPrompt(res.enhancedPromptBn);
      if (res.enhancedPromptEn) setEnhancedEn(res.enhancedPromptEn);
      if (res.suggestedNegativePrompt) setNegativePrompt(res.suggestedNegativePrompt);
      if (
        res.recommendedCamera === 'zoom-in' ||
        res.recommendedCamera === 'zoom-out' ||
        res.recommendedCamera === 'pan-left' ||
        res.recommendedCamera === 'pan-right' ||
        res.recommendedCamera === 'ken-burns' ||
        res.recommendedCamera === 'action-shake'
      ) {
        setCameraMovement(res.recommendedCamera);
      }
      if (
        res.recommendedMoodMusic === 'cinematic' ||
        res.recommendedMoodMusic === 'comedy' ||
        res.recommendedMoodMusic === 'emotional' ||
        res.recommendedMoodMusic === 'action' ||
        res.recommendedMoodMusic === 'islamic-ambient'
      ) {
        setMusicMood(res.recommendedMoodMusic);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t('Prompt Enhancer failed.', 'প্রম্পট উন্নত করা যায়নি।')
      );
    } finally {
      setLoadingAi(null);
    }
  };

  const handleGenerate = async () => {
    setError(null);
    if (!prompt.trim()) {
      setError(t('Please enter a video prompt.', 'অনুগ্রহ করে ভিডিওর প্রম্পট লিখুন।'));
      return;
    }

    try {
      if (isRealAiMode) {
        setProgress({
          pct: 20,
          label: t(
            'Generating real AI diffusion video via Hugging Face LTX-Video...',
            'Hugging Face LTX-Video দিয়ে আসল AI ভিডিও তৈরি হচ্ছে...'
          ),
        });
        const aiPrompt = enhancedEn.trim()
          ? `${enhancedEn.trim()}, ${style}, ${cameraAngle}`
          : `${prompt.trim()} (${style}, ${cameraAngle})`;

        const aiRes = await generateExternalAiVideoApi({
          modelId: 'hf-ltx-video',
          prompt: aiPrompt,
          negativePrompt: negativePrompt.trim(),
          aspectRatio: settings.aspectRatio,
          resolution: settings.resolution,
          durationSec: Math.min(5, Math.max(2, durationSec)),
        });

        setProgress({
          pct: 85,
          label: t('Finalizing real AI MP4 video...', 'আসল AI MP4 ভিডিও সংরক্ষণ হচ্ছে...'),
        });

        const videoBlob = base64ToBlob(aiRes.dataBase64, aiRes.mimeType || 'video/mp4');
        const meta = await extractVideoThumbnailAndDuration(videoBlob, 3);

        const creation: SavedCreation = {
          id: `ai-${Date.now()}`,
          title: prompt.trim().slice(0, 44),
          type: 'video',
          studio: 'Text to Video',
          prompt: aiRes.resolvedPrompt || prompt.trim(),
          aspectRatio:
            settings.aspectRatio === 'custom'
              ? `${settings.customWidthRatio}:${settings.customHeightRatio}`
              : settings.aspectRatio,
          resolution: settings.resolution,
          durationSec: meta.durationSec,
          engineMode: 'real-ai-model',
          modelName: aiRes.modelUsed,
          mimeType: aiRes.mimeType || 'video/mp4',
          blob: videoBlob,
          thumbnailDataUrl: meta.thumbnailDataUrl,
          createdAt: Date.now(),
        };

        await saveCreation(creation);
        onCreationSaved(creation);
        setResult(creation);
        setProgress(null);
        return;
      }

      setProgress({
        pct: 8,
        label: t('Preparing scene and audio...', 'দৃশ্য ও অডিও প্রস্তুত করা হচ্ছে...'),
      });
      let ttsAudioDataUrl: string | undefined;
      if (includeVoice) {
        setProgress({
          pct: 18,
          label: t('Generating AI voiceover...', 'AI ভয়েস তৈরি করা হচ্ছে...'),
        });
        const tts = await generateTtsApi({
          text: prompt.trim().slice(0, 260),
          voiceName: 'Kore',
          style: 'Cinematic narrator voice',
        });
        ttsAudioDataUrl = tts.audioDataUrl;
      }

      const { width, height } = getPixelDimensions(
        settings.aspectRatio,
        settings.resolution,
        settings.customWidthRatio,
        settings.customHeightRatio,
        settings.lowRamMode
      );

      const rendered = await renderStoryboardToVideo({
        scenes: [
          {
            titleBn: style,
            visualDescriptionBn: prompt.trim(),
            dialogueBn: prompt.trim(),
            durationSec,
            cameraMovement,
            musicMood,
            ttsAudioDataUrl,
            paletteHex: '#1b113d',
            accentHex: '#7c3aed',
            transition: 'fade',
          },
        ],
        width,
        height,
        fps: settings.lowRamMode ? 20 : 24,
        showSubtitles: true,
        lang,
        onProgress: (pct, label) => setProgress({ pct, label }),
      });

      const creation: SavedCreation = {
        id: `cre-${Date.now()}`,
        title: prompt.trim().slice(0, 44),
        type: 'video',
        studio: 'Text to Video',
        prompt: prompt.trim(),
        aspectRatio:
          settings.aspectRatio === 'custom'
            ? `${settings.customWidthRatio}:${settings.customHeightRatio}`
            : settings.aspectRatio,
        resolution: settings.resolution,
        durationSec: rendered.totalDurationSec,
        engineMode: 'studio-motion-renderer',
        modelName: 'Studio Motion & Voice Composer',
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
      setError(
        err instanceof Error ? err.message : t('Video generation failed.', 'ভিডিও তৈরি করা যায়নি।')
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl studio-glass-elevated p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-amber-300">
            <Clapperboard className="h-3.5 w-3.5" />
            <span>{t('Stage 01 · AI Video Generator', 'স্টেজ ০১ · AI ভিডিও জেনারেটর')}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {t('Text to Video Studio', 'Text to Video — লেখা থেকে ভিডিও')}
          </h2>
          <p className="text-sm text-slate-300 max-w-2xl">
            {t(
              'Write your scene prompt, refine it with AI Prompt Enhancer, pick duration & quality, and generate a real MP4.',
              'বাংলা বা ইংরেজিতে দৃশ্য লিখুন, AI এনহ্যান্সার দিয়ে সমৃদ্ধ করুন এবং পছন্দের কোয়ালিটিতে আসল MP4 তৈরি করুন।'
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          <div className="cinema-frame-corners rounded-3xl studio-glass-elevated p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-amber-200/90">
                {t('Director Prompt Slate', 'ডিরেক্টর প্রম্পট বক্স')}
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleLoadSuggestions}
                  disabled={loadingAi !== null}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-400/20 transition"
                >
                  {loadingAi === 'suggest' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Lightbulb className="h-3.5 w-3.5 text-amber-300" />
                  )}
                  <span>{t('Prompt Suggestions', 'প্রম্পট সাজেশন')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleEnhancePrompt}
                  disabled={loadingAi !== null}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-violet-400/45 bg-violet-600/30 px-3 py-1.5 text-xs font-semibold text-violet-100 hover:bg-violet-600/45 transition"
                >
                  {loadingAi === 'enhance' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5 text-violet-300" />
                  )}
                  <span>{t('AI Prompt Enhancer', 'AI প্রম্পট এনহ্যান্সার')}</span>
                </button>
              </div>
            </div>

            <textarea
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t(
                'e.g., Rainy night in a neon-lit city street, reflections shimmering on wet asphalt, cinematic drama atmosphere...',
                'যেমন: বৃষ্টির রাতে শহরের রাস্তায় নিয়ন আলোর প্রতিফলন, সিনেমাটিক ড্রামা পরিবেশ...'
              )}
              className="w-full rounded-2xl border border-white/15 bg-black/50 p-4 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none leading-relaxed"
            />

            {suggestions.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-amber-400/20 bg-black/40 p-3.5">
                <div className="text-xs font-semibold text-amber-300">
                  {t('Suggested Ideas (Tap to apply):', 'প্রস্তাবিত আইডিয়া (ট্যাপ করে ব্যবহার করুন):')}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {suggestions.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setPrompt(s.promptBn);
                        setEnhancedEn(s.promptEn);
                      }}
                      className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-left hover:border-amber-400/35 hover:bg-white/[0.07] transition"
                    >
                      <div className="text-xs font-bold text-white">{s.titleBn}</div>
                      <div className="mt-0.5 text-xs text-slate-400 line-clamp-2">{s.promptBn}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {enhancedEn && (
              <div className="rounded-2xl border border-violet-400/25 bg-violet-500/[0.08] p-3.5 text-xs text-slate-200">
                <div className="font-semibold text-violet-300 mb-1">
                  {t('Enhanced Visual Description:', 'সমৃদ্ধ ভিজ্যুয়াল প্রম্পট:')}
                </div>
                <p className="leading-relaxed">{enhancedEn}</p>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                {t('Negative Prompt (Things to avoid)', 'নেগেটিভ প্রম্পট (যা বাদ রাখতে চান)')}
              </label>
              <input
                type="text"
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-black/45 px-3.5 text-xs text-slate-200 focus:border-amber-400/70 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {t('Video Style', 'ভিডিও স্টাইল')}
                </label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0c081a] px-3 text-sm text-white focus:border-amber-400/70 focus:outline-none"
                >
                  {VIDEO_STYLES.map((st) => (
                    <option key={st.value} value={st.value}>
                      {lang === 'bn' ? st.bn : st.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {t('Camera Angle', 'ক্যামেরা অ্যাঙ্গেল')}
                </label>
                <select
                  value={cameraAngle}
                  onChange={(e) => setCameraAngle(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0c081a] px-3 text-sm text-white focus:border-amber-400/70 focus:outline-none"
                >
                  {CAMERA_ANGLES.map((ca) => (
                    <option key={ca.value} value={ca.value}>
                      {lang === 'bn' ? ca.bn : ca.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {isRealAiMode
                    ? t(
                        `AI Clip Duration (${Math.min(5, Math.max(2, durationSec))}s)`,
                        `AI ক্লিপের দৈর্ঘ্য (${Math.min(5, Math.max(2, durationSec))} সেকেন্ড)`
                      )
                    : t(`Video Duration (${durationSec}s)`, `ভিডিওর দৈর্ঘ্য (${durationSec} সেকেন্ড)`)}
                </label>
                <div className={`grid gap-1.5 ${isRealAiMode ? 'grid-cols-4' : 'grid-cols-5'}`}>
                  {(isRealAiMode ? [2, 3, 4, 5] : [5, 10, 15, 20, 30]).map((sec) => {
                    const activeVal = isRealAiMode ? Math.min(5, Math.max(2, durationSec)) : durationSec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setDurationSec(sec)}
                        className={`min-h-[44px] rounded-xl border text-xs font-bold font-mono-tabular transition ${
                          activeVal === sec
                            ? 'border-amber-400/80 bg-gradient-to-br from-amber-400/20 to-violet-600/30 text-white'
                            : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                        }`}
                      >
                        {sec}s
                      </button>
                    );
                  })}
                </div>
              </div>

              {!isRealAiMode ? (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    {t('AI Voice & Music', 'AI ভয়েস ও মিউজিক')}
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIncludeVoice(!includeVoice)}
                      className={`min-h-[44px] flex-1 rounded-xl border px-3 text-xs font-semibold transition ${
                        includeVoice
                          ? 'border-violet-400 bg-violet-600/30 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300'
                      }`}
                    >
                      {includeVoice ? t('Voice: On', 'ভয়েস: চালু') : t('Voice: Off', 'ভয়েস: বন্ধ')}
                    </button>
                    <select
                      value={musicMood}
                      onChange={(e) => setMusicMood(e.target.value as MusicMood)}
                      className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#0c081a] px-2.5 text-xs text-white"
                    >
                      <option value="cinematic">{t('Cinematic', 'সিনেমাটিক')}</option>
                      <option value="emotional">{t('Drama', 'ড্রামা')}</option>
                      <option value="comedy">{t('Comedy', 'কমেডি')}</option>
                      <option value="action">{t('Action', 'অ্যাকশন')}</option>
                      <option value="none">{t('Silent', 'নীরব')}</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3 text-[11px] text-emerald-100 leading-relaxed flex items-center">
                  {t(
                    'Free Hugging Face LTX-Video generates silent AI shots (2–5s). Add AI voice & music afterward in Video Editor.',
                    'ফ্রি Hugging Face LTX-Video আসল AI ভিডিও শট (২–৫ সে.) তৈরি করে। পরে Video Editor-এ AI ভয়েস ও মিউজিক যোগ করতে পারবেন।'
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <VideoSettingsPanel
            settings={settings}
            onChange={onSettingsChange}
            models={models}
            mode="text"
          />

          {error && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3.5 text-xs text-rose-200 leading-relaxed">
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
            onClick={handleGenerate}
            disabled={Boolean(progress)}
            className="cinema-gold-cta flex w-full min-h-[54px] items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-sm font-bold text-white transition active:scale-[0.99] disabled:opacity-60"
          >
            {progress ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Sparkles className="h-5 w-5" />
            )}
            <span>
              {progress
                ? t('Generating Video...', 'ভিডিও তৈরি হচ্ছে...')
                : t('Generate Video', 'ভিডিও তৈরি করুন')}
            </span>
          </button>

          {result && <VideoResultCard creation={result} onOpenInEditor={onOpenInEditor} />}
        </div>
      </div>
    </div>
  );
};
