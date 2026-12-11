import React, { useEffect, useState } from 'react';
import { Film, Laugh, Loader2, Sparkles, Swords, Upload, Users } from 'lucide-react';
import { generateExternalAiVideoApi, generateStudioScriptApi, generateTtsApi } from '../../lib/api';
import { saveCreation } from '../../lib/db';
import { useLanguage } from '../../lib/i18n';
import { readAndOptimizeImage, validateImageFile } from '../../lib/validators';
import { getPixelDimensions, renderStoryboardToVideo } from '../../lib/videoRenderer';
import type {
  AIModelStatus,
  MusicMood,
  SavedCharacter,
  SavedCreation,
  StoryScene,
  VideoRenderSettings,
} from '../../types/studio';
import { VideoResultCard } from '../VideoResultCard';
import { VideoSettingsPanel } from '../VideoSettingsPanel';

interface GenreStudioProps {
  studioType: 'funny' | 'drama' | 'action';
  settings: VideoRenderSettings;
  onSettingsChange: (s: VideoRenderSettings) => void;
  models: AIModelStatus[];
  characters: SavedCharacter[];
  onCreationSaved: (creation: SavedCreation) => void;
  onOpenInEditor: (creation: SavedCreation) => void;
  initialIdea?: string;
}

const STUDIO_META: Record<
  'funny' | 'drama' | 'action',
  {
    titleEn: string;
    titleBn: string;
    subtitleEn: string;
    subtitleBn: string;
    stageLabelEn: string;
    stageLabelBn: string;
    iconBg: string;
    defaultMood: MusicMood;
    presets: Array<{ value: string; en: string; bn: string }>;
    placeholderEn: string;
    placeholderBn: string;
  }
> = {
  funny: {
    titleEn: 'AI Funny & Comedy Studio',
    titleBn: 'AI Funny Studio — ফানি ও কমেডি ভিডিও',
    subtitleEn: 'Create AI comedy skits, funny cartoons, talking animals, and viral short videos.',
    subtitleBn: 'AI কমেডি, ফানি কার্টুন, মজার প্রাণী ও ভাইরাল শর্ট কমেডি ভিডিও তৈরি করুন।',
    stageLabelEn: 'Comedy Soundstage',
    stageLabelBn: 'কমেডি প্রোডাকশন স্টেজ',
    iconBg: 'from-amber-400/25 to-orange-600/20 border-amber-400/35 text-amber-300',
    defaultMood: 'comedy',
    presets: [
      { value: 'AI Comedy', en: 'AI Comedy', bn: 'AI কমেডি' },
      { value: 'Funny Cartoon', en: 'Funny Cartoon', bn: 'ফানি কার্টুন' },
      { value: 'Funny Animal', en: 'Funny Animal', bn: 'ফানি অ্যানিমেল' },
      { value: 'Funny Comedy Skit', en: 'Funny Comedy Skit', bn: 'মজার কমেডি স্কিট' },
      { value: 'Hilarious Dialogue', en: 'Hilarious Dialogue', bn: 'হাসির সংলাপ' },
      { value: 'Viral Short Video', en: 'Viral Short Video', bn: 'ভাইরাল শর্ট ভিডিও' },
    ],
    placeholderEn: 'e.g., A lazy friend arrives late to work and gives the boss increasingly absurd excuses...',
    placeholderBn: 'যেমন: এক অলস বন্ধু অফিসে দেরি করে এসে বসকে অদ্ভুত সব অজুহাত দিচ্ছে...',
  },
  drama: {
    titleEn: 'AI Drama Studio',
    titleBn: 'AI Drama Studio — নাটক ও শিক্ষণীয় গল্প',
    subtitleEn: 'Create romantic, family, emotional, social awareness, and educational dramas.',
    subtitleBn: 'রোমান্টিক, পারিবারিক, আবেগপূর্ণ, সামাজিক ও ইসলামিক শিক্ষণীয় নাটক তৈরি করুন।',
    stageLabelEn: 'Drama Soundstage',
    stageLabelBn: 'ড্রামা প্রোডাকশন স্টেজ',
    iconBg: 'from-blue-500/25 to-violet-600/20 border-blue-400/35 text-blue-300',
    defaultMood: 'emotional',
    presets: [
      { value: 'Classic Drama', en: 'Classic Drama', bn: 'সাধারণ নাটক' },
      { value: 'Romantic Drama', en: 'Romantic Drama', bn: 'রোমান্টিক নাটক' },
      { value: 'Family Drama', en: 'Family Drama', bn: 'পারিবারিক নাটক' },
      { value: 'Emotional / Sad Story', en: 'Emotional / Sad Story', bn: 'আবেগপূর্ণ / কষ্টের গল্প' },
      { value: 'Social Awareness Drama', en: 'Social Awareness Drama', bn: 'সামাজিক সচেতনতা' },
      { value: 'Islamic Educational Story', en: 'Islamic Educational Story', bn: 'ইসলামিক শিক্ষণীয় গল্প' },
    ],
    placeholderEn: 'e.g., An elderly father waits at the train station for his son while reflecting on shared memories...',
    placeholderBn: 'যেমন: একজন বৃদ্ধ বাবা রেলস্টেশনে ছেলের অপেক্ষায় বসে পুরনো দিনের কথা মনে করছেন...',
  },
  action: {
    titleEn: 'AI Action Studio',
    titleBn: 'AI Action Studio — অ্যাকশন ও সুপারহিরো',
    subtitleEn: 'Create fighting scenes, superhero battles, martial arts, adventure, and thrillers.',
    subtitleBn: 'ফাইটিং দৃশ্য, সুপারহিরো ব্যাটল, মার্শাল আর্ট, অ্যাডভেঞ্চার ও থ্রিলার ভিডিও তৈরি করুন।',
    stageLabelEn: 'Action & VFX Stage',
    stageLabelBn: 'অ্যাকশন ও থ্রিলার স্টেজ',
    iconBg: 'from-rose-500/25 to-amber-500/20 border-rose-400/35 text-rose-300',
    defaultMood: 'action',
    presets: [
      { value: 'Fighting Scene', en: 'Fighting Scene', bn: 'ফাইটিং দৃশ্য' },
      { value: 'Superhero Scene', en: 'Superhero Scene', bn: 'সুপারহিরো দৃশ্য' },
      { value: 'Martial Arts', en: 'Martial Arts', bn: 'মার্শাল আর্ট' },
      { value: 'Adventure', en: 'Adventure', bn: 'অ্যাডভেঞ্চার' },
      { value: 'Thriller', en: 'Thriller', bn: 'থ্রিলার' },
      { value: 'Cinematic Action Movie', en: 'Cinematic Action Movie', bn: 'সিনেমাটিক অ্যাকশন মুভি' },
    ],
    placeholderEn: 'e.g., On a rainy rooftop at midnight, a masked hero faces off against rogue cyber-mercenaries...',
    placeholderBn: 'যেমন: মধ্যরাতের বৃষ্টির মধ্যে ছাদের ওপর মুখোশধারী নায়ক ভিলেনদের মুখোমুখি...',
  },
};

export const GenreStudio: React.FC<GenreStudioProps> = ({
  studioType,
  settings,
  onSettingsChange,
  models,
  characters,
  onCreationSaved,
  onOpenInEditor,
  initialIdea,
}) => {
  const { lang, t } = useLanguage();
  const meta = STUDIO_META[studioType];
  const [subGenre, setSubGenre] = useState(meta.presets[0].value);
  const [idea, setIdea] = useState(initialIdea ?? '');
  const [selectedCharIds, setSelectedCharIds] = useState<string[]>([]);
  const [scriptData, setScriptData] = useState<{
    titleBn: string;
    hookLineBn: string;
    scenes: StoryScene[];
  } | null>(null);
  const [loadingScript, setLoadingScript] = useState(false);
  const [generatingSceneArtIdx, setGeneratingSceneArtIdx] = useState<number | null>(null);
  const [renderProgress, setRenderProgress] = useState<{ pct: number; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SavedCreation | null>(null);

  useEffect(() => {
    setSubGenre(meta.presets[0].value);
    setScriptData(null);
    setResult(null);
    if (initialIdea && initialIdea.trim()) {
      setIdea(initialIdea);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studioType, initialIdea]);

  const toggleChar = (id: string) => {
    setSelectedCharIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleGenerateScript = async () => {
    setError(null);
    if (!idea.trim()) {
      setError(t('Please enter your video idea.', 'অনুগ্রহ করে আপনার ভিডিওর আইডিয়া লিখুন।'));
      return;
    }
    setLoadingScript(true);
    try {
      const attached = characters.filter((c) => selectedCharIds.includes(c.id));
      const data = await generateStudioScriptApi({
        studio: studioType,
        subGenre,
        idea: idea.trim(),
        lang,
        characters: attached,
      });
      setScriptData(data);
      setResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Failed to generate script.', 'স্ক্রিপ্ট তৈরি করা যায়নি।'));
    } finally {
      setLoadingScript(false);
    }
  };

  const handleSceneImage = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !scriptData) return;
    const errMsg = validateImageFile(file, lang);
    if (errMsg) {
      setError(errMsg);
      return;
    }
    try {
      const dataUrl = await readAndOptimizeImage(file, settings.lowRamMode ? 960 : 1280);
      const next = [...scriptData.scenes];
      next[idx] = { ...next[idx], customImageDataUrl: dataUrl };
      setScriptData({ ...scriptData, scenes: next });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Could not read image.', 'ছবি লোড করা যায়নি।'));
    }
    e.target.value = '';
  };

  const handleGenerateSceneArt = async (idx: number) => {
    if (!scriptData) return;
    const sc = scriptData.scenes[idx];
    if (!sc) return;
    setError(null);
    setGeneratingSceneArtIdx(idx);
    try {
      const res = await generateExternalAiVideoApi({
        modelId: 'hf-flux-schnell',
        prompt: sc.visualPromptEn || sc.visualDescriptionBn || sc.titleBn,
        aspectRatio: settings.aspectRatio,
      });
      const next = [...scriptData.scenes];
      next[idx] = {
        ...next[idx],
        customImageDataUrl: `data:${res.mimeType};base64,${res.dataBase64}`,
      };
      setScriptData({ ...scriptData, scenes: next });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Could not generate AI scene image.', 'AI দৃশ্যের ছবি তৈরি করা যায়নি।')
      );
    } finally {
      setGeneratingSceneArtIdx(null);
    }
  };

  const handleRenderVideo = async () => {
    if (!scriptData || scriptData.scenes.length === 0) return;
    setError(null);
    try {
      setRenderProgress({
        pct: 5,
        label: t('Generating AI voices for scenes...', 'দৃশ্যের জন্য AI ভয়েস তৈরি হচ্ছে...'),
      });
      const scenesWithVoice = [...scriptData.scenes];
      for (let i = 0; i < scenesWithVoice.length; i++) {
        const sc = scenesWithVoice[i];
        if (sc.dialogueBn?.trim() && !sc.ttsAudioDataUrl) {
          setRenderProgress({
            pct: 5 + Math.round(((i + 1) / scenesWithVoice.length) * 20),
            label: t(
              `Generating AI voice for Scene ${i + 1}...`,
              `দৃশ্য ${i + 1}-এর ভয়েস তৈরি হচ্ছে...`
            ),
          });
          try {
            const matchedChar = characters.find(
              (c) => c.name.toLowerCase() === sc.speakerName?.toLowerCase()
            );
            const tts = await generateTtsApi({
              text: sc.dialogueBn,
              voiceName: matchedChar?.voiceName || (i % 2 === 0 ? 'Puck' : 'Kore'),
              style: sc.voiceStyle || `${subGenre} expressive voice`,
            });
            scenesWithVoice[i] = { ...sc, ttsAudioDataUrl: tts.audioDataUrl };
          } catch {
            // Continue smoothly if single TTS fails
          }
        }
      }

      const { width, height } = getPixelDimensions(
        settings.aspectRatio,
        settings.resolution,
        settings.customWidthRatio,
        settings.customHeightRatio,
        settings.lowRamMode
      );

      const moodToUse: MusicMood =
        subGenre.includes('Islamic') ? 'islamic-ambient' : meta.defaultMood;

      const rendered = await renderStoryboardToVideo({
        scenes: scenesWithVoice.map((sc) => ({
          titleBn: `${sc.sceneNumber}. ${sc.titleBn}`,
          visualDescriptionBn: sc.visualDescriptionBn,
          dialogueBn: `${sc.speakerName}: ${sc.dialogueBn}`,
          durationSec: Math.max(5, Math.min(12, sc.durationSec || 7)),
          imageDataUrl: sc.customImageDataUrl,
          cameraMovement: sc.cameraMovement || (studioType === 'action' ? 'action-shake' : 'ken-burns'),
          paletteHex: sc.paletteHex || '#190f38',
          accentHex: sc.accentHex || '#8b5cf6',
          musicMood: sc.musicMood || moodToUse,
          ttsAudioDataUrl: sc.ttsAudioDataUrl,
          character: characters.find(
            (c) => c.name.toLowerCase() === sc.speakerName?.toLowerCase()
          ),
          transition: studioType === 'action' ? 'flash' : 'fade',
        })),
        width,
        height,
        fps: settings.lowRamMode ? 20 : 24,
        showSubtitles: true,
        lang,
        onProgress: (pct, label) => setRenderProgress({ pct: Math.max(25, pct), label }),
      });

      const creation: SavedCreation = {
        id: `cre-${Date.now()}`,
        title: scriptData.titleBn || subGenre,
        type: 'video',
        studio: subGenre,
        prompt: idea.trim(),
        aspectRatio:
          settings.aspectRatio === 'custom'
            ? `${settings.customWidthRatio}:${settings.customHeightRatio}`
            : settings.aspectRatio,
        resolution: settings.resolution,
        durationSec: rendered.totalDurationSec,
        engineMode: 'studio-motion-renderer',
        modelName: 'AI Script + TTS + Motion Engine',
        mimeType: rendered.mimeType,
        blob: rendered.blob,
        thumbnailDataUrl: rendered.thumbnailDataUrl,
        createdAt: Date.now(),
      };

      await saveCreation(creation);
      onCreationSaved(creation);
      setResult(creation);
      setRenderProgress(null);
    } catch (err) {
      setRenderProgress(null);
      setError(err instanceof Error ? err.message : t('Failed to create video.', 'ভিডিও তৈরি করা যায়নি।'));
    }
  };

  const HeaderIcon = studioType === 'funny' ? Laugh : studioType === 'drama' ? Film : Swords;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl studio-glass-elevated p-5 sm:p-6 flex items-start gap-4">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border bg-gradient-to-br ${meta.iconBg}`}
        >
          <HeaderIcon className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-300">
            {lang === 'bn' ? meta.stageLabelBn : meta.stageLabelEn}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {lang === 'bn' ? meta.titleBn : meta.titleEn}
          </h2>
          <p className="text-sm text-slate-300">
            {lang === 'bn' ? meta.subtitleBn : meta.subtitleEn}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          <div className="cinema-frame-corners rounded-3xl studio-glass-elevated p-5 space-y-4">
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-amber-200/90">
                {t('Select Category', 'ধরন নির্বাচন করুন')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {meta.presets.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setSubGenre(preset.value)}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      subGenre === preset.value
                        ? 'border-amber-400/80 bg-gradient-to-br from-amber-400/20 to-violet-600/30 text-white'
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                    }`}
                  >
                    {lang === 'bn' ? preset.bn : preset.en}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-amber-200/90">
                {t('Describe Your Idea', 'আপনার ভিডিওর আইডিয়া বা বিষয় লিখুন')}
              </label>
              <textarea
                rows={4}
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                placeholder={lang === 'bn' ? meta.placeholderBn : meta.placeholderEn}
                className="w-full rounded-2xl border border-white/15 bg-black/50 p-4 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
              />
            </div>

            {characters.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                  <Users className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{t('Attach Characters (Optional):', 'চরিত্র যুক্ত করুন (ঐচ্ছিক):')}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {characters.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleChar(ch.id)}
                      className={`min-h-[40px] rounded-xl border px-3 py-1 text-xs font-semibold transition ${
                        selectedCharIds.includes(ch.id)
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {ch.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateScript}
              disabled={loadingScript}
              className="cinema-violet-cta flex w-full min-h-[50px] items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold text-white transition disabled:opacity-60"
            >
              {loadingScript ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>
                {loadingScript
                  ? t('Writing AI Script & Scenes...', 'AI স্ক্রিপ্ট ও দৃশ্য তৈরি হচ্ছে...')
                  : t('Generate AI Script & Scenes', 'AI দিয়ে স্ক্রিপ্ট ও দৃশ্য তৈরি করুন')}
              </span>
            </button>
          </div>

          {scriptData && (
            <div className="rounded-3xl studio-glass-elevated p-5 space-y-4">
              <div>
                <h3 className="text-xl font-bold text-white">{scriptData.titleBn}</h3>
                <p className="text-xs text-amber-300 mt-0.5">{scriptData.hookLineBn}</p>
              </div>
              <div className="space-y-3">
                {scriptData.scenes.map((sc, idx) => (
                  <div
                    key={sc.sceneNumber}
                    className="rounded-2xl border border-white/12 bg-black/45 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">
                        {t('Scene', 'দৃশ্য')} {sc.sceneNumber}: {sc.titleBn}
                      </span>
                      <span className="text-amber-200/80 font-mono-tabular">{sc.durationSec}s</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{sc.visualDescriptionBn}</p>
                    <input
                      type="text"
                      value={sc.dialogueBn}
                      onChange={(e) => {
                        const next = [...scriptData.scenes];
                        next[idx] = { ...sc, dialogueBn: e.target.value };
                        setScriptData({ ...scriptData, scenes: next });
                      }}
                      className="w-full min-h-[42px] rounded-xl border border-white/12 bg-black/50 px-3 text-xs text-white focus:border-amber-400/70 focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] text-slate-200 hover:bg-white/10">
                        <Upload className="h-3.5 w-3.5 text-blue-400" />
                        <span>
                          {sc.customImageDataUrl
                            ? t('Photo Attached', 'ছবি যুক্ত হয়েছে')
                            : t('Add Scene Photo', 'দৃশ্যে ছবি দিন')}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => handleSceneImage(idx, e)}
                          className="hidden"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => handleGenerateSceneArt(idx)}
                        disabled={generatingSceneArtIdx !== null}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/12 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                      >
                        {generatingSceneArtIdx === idx ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {generatingSceneArtIdx === idx
                            ? t('Generating AI Art...', 'AI ছবি তৈরি হচ্ছে...')
                            : t('Free AI Scene Art', 'ফ্রি AI দৃশ্যের ছবি')}
                        </span>
                      </button>
                    </div>
                    {sc.customImageDataUrl && (
                      <img
                        src={sc.customImageDataUrl}
                        alt={sc.titleBn}
                        referrerPolicy="no-referrer"
                        className="h-28 w-44 rounded-xl object-cover border border-amber-400/25"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-5">
          <VideoSettingsPanel
            settings={settings}
            onChange={onSettingsChange}
            models={models}
            mode="story"
          />

          {error && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {renderProgress && (
            <div className="rounded-2xl studio-glass-elevated p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-amber-200">
                <span className="flex items-center gap-2 font-medium">
                  <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                  {renderProgress.label}
                </span>
                <span className="font-mono-tabular font-bold">{renderProgress.pct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-violet-500 to-blue-500 transition-all"
                  style={{ width: `${renderProgress.pct}%` }}
                />
              </div>
            </div>
          )}

          {scriptData && (
            <button
              type="button"
              onClick={handleRenderVideo}
              disabled={Boolean(renderProgress)}
              className="cinema-gold-cta flex w-full min-h-[54px] items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-sm font-bold text-white transition active:scale-[0.99] disabled:opacity-60"
            >
              {renderProgress ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Film className="h-5 w-5" />
              )}
              <span>
                {renderProgress
                  ? t('Creating Video...', 'ভিডিও তৈরি হচ্ছে...')
                  : t('Render Video with Voice & Music', 'ভয়েস ও মিউজিকসহ ভিডিও তৈরি করুন')}
              </span>
            </button>
          )}

          {result && <VideoResultCard creation={result} onOpenInEditor={onOpenInEditor} />}
        </div>
      </div>
    </div>
  );
};
