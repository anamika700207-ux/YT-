import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clapperboard,
  Film,
  Loader2,
  Sparkles,
  Upload,
  Users,
  Volume2,
} from 'lucide-react';
import { generateExternalAiVideoApi, generateTtsApi, storyToMovieApi } from '../../lib/api';
import { saveCreation } from '../../lib/db';
import { useLanguage } from '../../lib/i18n';
import { readAndOptimizeImage, validateImageFile } from '../../lib/validators';
import { getPixelDimensions, renderStoryboardToVideo } from '../../lib/videoRenderer';
import type {
  AIModelStatus,
  SavedCharacter,
  SavedCreation,
  StoryMoviePlan,
  VideoRenderSettings,
} from '../../types/studio';
import { VideoResultCard } from '../VideoResultCard';
import { VideoSettingsPanel } from '../VideoSettingsPanel';

interface StoryToMovieStudioProps {
  settings: VideoRenderSettings;
  onSettingsChange: (s: VideoRenderSettings) => void;
  models: AIModelStatus[];
  characters: SavedCharacter[];
  onCreationSaved: (creation: SavedCreation) => void;
  onOpenInEditor: (creation: SavedCreation) => void;
  modeTitle?: string;
  initialStory?: string;
}

const MOVIE_DURATIONS = [
  { minutes: 1, labelEn: '1 min', labelBn: '১ মিনিট' },
  { minutes: 3, labelEn: '3 min', labelBn: '৩ মিনিট' },
  { minutes: 5, labelEn: '5 min', labelBn: '৫ মিনিট' },
  { minutes: 10, labelEn: '10 min', labelBn: '১০ মিনিট' },
  { minutes: 15, labelEn: '15 min', labelBn: '১৫ মিনিট' },
  { minutes: 30, labelEn: '30 min', labelBn: '৩০ মিনিট' },
];

const GENRES = [
  { value: 'Cinematic Drama', en: 'Cinematic Drama', bn: 'সিনেমাটিক নাটক' },
  { value: 'Family & Emotional Story', en: 'Family & Emotional Story', bn: 'পারিবারিক ও আবেগপূর্ণ গল্প' },
  { value: 'Action & Adventure', en: 'Action & Adventure', bn: 'অ্যাকশন ও অ্যাডভেঞ্চার' },
  { value: 'Funny & Comedy Movie', en: 'Funny & Comedy Movie', bn: 'কমেডি ও মজার সিনেমা' },
  { value: 'Inspirational / Moral Story', en: 'Inspirational / Moral Story', bn: 'অনুপ্রেরণামূলক / নৈতিক গল্প' },
  { value: 'Thriller & Mystery', en: 'Thriller & Mystery', bn: 'থ্রিলার ও রহস্য' },
];

export const StoryToMovieStudio: React.FC<StoryToMovieStudioProps> = ({
  settings,
  onSettingsChange,
  models,
  characters,
  onCreationSaved,
  onOpenInEditor,
  modeTitle,
  initialStory,
}) => {
  const { lang, t } = useLanguage();
  const [story, setStory] = useState(initialStory ?? '');
  const [durationMinutes, setDurationMinutes] = useState(1);
  const [genre, setGenre] = useState(GENRES[0].value);
  const [selectedCharacterIds, setSelectedCharacterIds] = useState<string[]>([]);

  const [plan, setPlan] = useState<StoryMoviePlan | null>(null);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [generatingVoices, setGeneratingVoices] = useState(false);
  const [generatingSceneArtIdx, setGeneratingSceneArtIdx] = useState<number | null>(null);
  const [renderProgress, setRenderProgress] = useState<{ pct: number; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SavedCreation | null>(null);

  useEffect(() => {
    if (initialStory && initialStory.trim()) {
      setStory(initialStory);
    }
  }, [initialStory]);

  const toggleChar = (id: string) => {
    setSelectedCharacterIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBuildScreenplay = async () => {
    setError(null);
    if (story.trim().length < 15) {
      setError(
        t(
          'Please write a story of at least 2-3 sentences.',
          'অনুগ্রহ করে কমপক্ষে ২-৩ লাইনের একটি গল্প লিখুন।'
        )
      );
      return;
    }
    setGeneratingPlan(true);
    try {
      const attached = characters.filter((c) => selectedCharacterIds.includes(c.id));
      const data = await storyToMovieApi({
        story: story.trim(),
        durationMinutes,
        genre,
        lang,
        characters: attached,
      });
      setPlan(data);
      setResult(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Failed to convert story into screenplay.', 'গল্প থেকে চিত্রনাট্য তৈরি করা যায়নি।')
      );
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleSceneImageUpload = async (
    sceneIdx: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !plan) return;
    const errMsg = validateImageFile(file, lang);
    if (errMsg) {
      setError(errMsg);
      return;
    }
    try {
      const dataUrl = await readAndOptimizeImage(file, settings.lowRamMode ? 960 : 1280);
      const nextScenes = [...plan.scenes];
      nextScenes[sceneIdx] = { ...nextScenes[sceneIdx], customImageDataUrl: dataUrl };
      setPlan({ ...plan, scenes: nextScenes });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Could not attach image.', 'ছবি যুক্ত করা যায়নি।'));
    }
    e.target.value = '';
  };

  const handleGenerateSceneArt = async (sceneIdx: number) => {
    if (!plan) return;
    const sc = plan.scenes[sceneIdx];
    if (!sc) return;
    setError(null);
    setGeneratingSceneArtIdx(sceneIdx);
    try {
      const res = await generateExternalAiVideoApi({
        modelId: 'hf-flux-schnell',
        prompt: sc.visualPromptEn || sc.visualDescriptionBn || sc.titleBn,
        aspectRatio: settings.aspectRatio,
      });
      const nextScenes = [...plan.scenes];
      nextScenes[sceneIdx] = {
        ...nextScenes[sceneIdx],
        customImageDataUrl: `data:${res.mimeType};base64,${res.dataBase64}`,
      };
      setPlan({ ...plan, scenes: nextScenes });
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

  const handleGenerateAllVoices = async () => {
    if (!plan) return;
    setError(null);
    setGeneratingVoices(true);
    try {
      const updated = [...plan.scenes];
      for (let i = 0; i < updated.length; i++) {
        const sc = updated[i];
        if (!sc.dialogueBn?.trim() || sc.ttsAudioDataUrl) continue;
        const matchedChar = characters.find(
          (c) => c.name.toLowerCase() === sc.speakerName?.toLowerCase()
        );
        const res = await generateTtsApi({
          text: sc.dialogueBn,
          voiceName: matchedChar?.voiceName || (i % 2 === 0 ? 'Kore' : 'Puck'),
          style: sc.voiceStyle || 'Cinematic dramatic voice',
        });
        updated[i] = { ...sc, ttsAudioDataUrl: res.audioDataUrl };
        setPlan({ ...plan, scenes: [...updated] });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Failed to generate AI voices.', 'ভয়েস তৈরি করা যায়নি।'));
    } finally {
      setGeneratingVoices(false);
    }
  };

  const handleRenderMovie = async () => {
    if (!plan || plan.scenes.length === 0) return;
    setError(null);
    try {
      setRenderProgress({
        pct: 2,
        label: t('Combining all scenes and dialogues...', 'সব দৃশ্য ও সংলাপ একত্রিত করা হচ্ছে...'),
      });
      const workingScenes = [...plan.scenes];
      for (let i = 0; i < workingScenes.length; i++) {
        const sc = workingScenes[i];
        if (sc.dialogueBn?.trim() && !sc.ttsAudioDataUrl) {
          setRenderProgress({
            pct: Math.round((i / workingScenes.length) * 20),
            label: t(
              `Generating AI voice for Scene ${i + 1}...`,
              `দৃশ্য ${i + 1}-এর AI ভয়েস তৈরি হচ্ছে...`
            ),
          });
          try {
            const matchedChar = characters.find(
              (c) => c.name.toLowerCase() === sc.speakerName?.toLowerCase()
            );
            const tts = await generateTtsApi({
              text: sc.dialogueBn,
              voiceName: matchedChar?.voiceName || (i % 2 === 0 ? 'Kore' : 'Puck'),
              style: sc.voiceStyle || 'Cinematic expressive dialogue',
            });
            workingScenes[i] = { ...sc, ttsAudioDataUrl: tts.audioDataUrl };
          } catch {
            // Continue smoothly if single TTS fails
          }
        }
      }
      setPlan({ ...plan, scenes: workingScenes });

      const { width, height } = getPixelDimensions(
        settings.aspectRatio,
        settings.resolution,
        settings.customWidthRatio,
        settings.customHeightRatio,
        settings.lowRamMode
      );

      const scenesToRender = workingScenes.map((sc) => {
        const matchedChar = characters.find(
          (c) => c.name.toLowerCase() === sc.speakerName?.toLowerCase()
        );
        return {
          titleBn: `${sc.sceneNumber}. ${sc.titleBn}`,
          visualDescriptionBn: sc.visualDescriptionBn,
          dialogueBn: `${sc.speakerName}: ${sc.dialogueBn}`,
          durationSec: Math.max(4, Math.min(15, sc.durationSec || 6)),
          imageDataUrl: sc.customImageDataUrl,
          cameraMovement: sc.cameraMovement || 'ken-burns',
          paletteHex: sc.paletteHex || '#160d33',
          accentHex: sc.accentHex || '#8b5cf6',
          musicMood: sc.musicMood || 'cinematic',
          ttsAudioDataUrl: sc.ttsAudioDataUrl,
          character: matchedChar,
          transition: 'fade' as const,
        };
      });

      const rendered = await renderStoryboardToVideo({
        scenes: scenesToRender,
        width,
        height,
        fps: settings.lowRamMode ? 20 : 24,
        showSubtitles: true,
        lang,
        onProgress: (pct, label) => setRenderProgress({ pct: Math.max(20, pct), label }),
      });

      const creation: SavedCreation = {
        id: `mov-${Date.now()}`,
        title: plan.movieTitleBn || 'AI Movie',
        type: 'movie',
        studio: 'Story to Movie',
        prompt: story.trim().slice(0, 120),
        aspectRatio:
          settings.aspectRatio === 'custom'
            ? `${settings.customWidthRatio}:${settings.customHeightRatio}`
            : settings.aspectRatio,
        resolution: settings.resolution,
        durationSec: rendered.totalDurationSec,
        engineMode: 'studio-motion-renderer',
        modelName: 'AI Script + TTS + Movie Engine',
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
      setError(
        err instanceof Error ? err.message : t('Could not render full movie.', 'সম্পূর্ণ সিনেমা তৈরি করা যায়নি।')
      );
    }
  };

  const heading =
    modeTitle || t('Hollywood Movie Production Studio', 'AI Movie Studio — গল্প থেকে সিনেমা');

  const stageStep = result ? 4 : plan ? 3 : story.trim().length >= 15 ? 2 : 1;
  const productionStages = [
    { step: 1, en: '1. Story & Cast', bn: '১. গল্প ও চরিত্র' },
    { step: 2, en: '2. AI Screenplay', bn: '২. AI চিত্রনাট্য' },
    { step: 3, en: '3. Visuals & Voices', bn: '৩. দৃশ্য ও ভয়েস' },
    { step: 4, en: '4. Final Movie Export', bn: '৪. সিনেমা এক্সপোর্ট' },
  ];

  return (
    <div className="space-y-6">
      {/* Luxury Production Header & Stage Tracker */}
      <div className="rounded-3xl studio-glass-elevated p-5 sm:p-6 space-y-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-amber-300">
            <Clapperboard className="h-3.5 w-3.5" />
            <span>{t('Multi-Scene Feature Production', 'মাল্টি-সিন সিনেমা প্রোডাকশন')}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">{heading}</h2>
          <p className="text-sm text-slate-300 max-w-3xl">
            {t(
              'Write your story — AI scripts scenes, locks character appearance across every shot, generates scene art & voices, adds background music & subtitles, and exports a full MP4 movie.',
              'গল্প লিখুন — AI চিত্রনাট্য বানাবে, সব দৃশ্যে চরিত্রের চেহারা ও পোশাক এক রাখবে, ভয়েস ও মিউজিক যুক্ত করে সম্পূর্ণ MP4 সিনেমা তৈরি করবে।'
            )}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {productionStages.map((st) => {
            const done = stageStep > st.step;
            const current = stageStep === st.step;
            return (
              <div
                key={st.step}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  current
                    ? 'border-amber-400/60 bg-amber-400/15 text-amber-100 shadow-[0_0_20px_-8px_rgba(230,184,92,0.5)]'
                    : done
                      ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                      : 'border-white/10 bg-white/[0.03] text-slate-400'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      current ? 'bg-amber-300' : 'bg-slate-600'
                    }`}
                  />
                )}
                <span className="truncate">{lang === 'bn' ? st.bn : st.en}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          {/* Stage 1: Story Input Deck */}
          <div className="cinema-frame-corners rounded-3xl studio-glass-elevated p-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-amber-200/90">
                {t('Story Treatment / Script Idea', 'আপনার গল্প বা কাহিনী লিখুন')}
              </label>
              <textarea
                rows={6}
                value={story}
                onChange={(e) => setStory(e.target.value)}
                placeholder={t(
                  'e.g., A determined young inventor from a quiet coastal town travels to the capital city to build a solar water purifier, overcoming setbacks and betrayal with the help of a loyal friend...',
                  'যেমন: গ্রামের এক সৎ যুবক শহরে এসে নতুন উদ্ভাবন শুরু করে, অনেক বাধার পর বন্ধুর সাহায্যে সে সফল হয়...'
                )}
                className="w-full rounded-2xl border border-white/15 bg-black/50 p-4 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {t('Movie Genre', 'সিনেমার ধরন')}
                </label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0c081a] px-3 text-sm text-white focus:border-amber-400/70 focus:outline-none"
                >
                  {GENRES.map((g) => (
                    <option key={g.value} value={g.value}>
                      {lang === 'bn' ? g.bn : g.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {t('Target Movie Length', 'সিনেমার দৈর্ঘ্য')}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {MOVIE_DURATIONS.map((d) => (
                    <button
                      key={d.minutes}
                      type="button"
                      onClick={() => setDurationMinutes(d.minutes)}
                      className={`min-h-[42px] rounded-xl border px-2 text-xs font-bold transition ${
                        durationMinutes === d.minutes
                          ? 'border-amber-400/80 bg-gradient-to-br from-amber-400/20 to-violet-600/30 text-white'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                      }`}
                    >
                      {lang === 'bn' ? d.labelBn : d.labelEn}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {durationMinutes >= 10 && (
              <p className="rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                {t(
                  'Tip: 10–30 minute movies generate many scenes. Keeping Mobile Low-RAM Mode enabled is recommended on Android phones.',
                  'টিপস: ১০–৩০ মিনিটের সিনেমায় অনেক দৃশ্য থাকে। অ্যান্ড্রয়েড ফোনে মোবাইল লো-র‍্যাম মোড চালু রাখা ভালো।'
                )}
              </p>
            )}

            {characters.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-white/10">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                  <Users className="h-3.5 w-3.5 text-emerald-400" />
                  <span>
                    {t(
                      'Lock Cast Characters Across Scenes:',
                      'সব দৃশ্যে এক চেহারা রাখতে চরিত্র বাছাই করুন:'
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {characters.map((ch) => {
                    const active = selectedCharacterIds.includes(ch.id);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => toggleChar(ch.id)}
                        className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {ch.referenceImageDataUrl && (
                          <img
                            src={ch.referenceImageDataUrl}
                            alt={ch.name}
                            referrerPolicy="no-referrer"
                            className="h-6 w-6 rounded-full object-cover"
                          />
                        )}
                        <span>{ch.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleBuildScreenplay}
              disabled={generatingPlan}
              className="cinema-violet-cta flex w-full min-h-[50px] items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold text-white transition disabled:opacity-60"
            >
              {generatingPlan ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <BookOpen className="h-4 w-4" />
              )}
              <span>
                {generatingPlan
                  ? t('Building Screenplay, Cast & Scenes...', 'চিত্রনাট্য, চরিত্র ও দৃশ্য তৈরি হচ্ছে...')
                  : t('Generate AI Screenplay & Scenes', 'গল্প থেকে চিত্রনাট্য ও দৃশ্য তৈরি করুন')}
              </span>
            </button>
          </div>

          {/* Stage 2 & 3: Screenplay, Consistency Sheet & Storyboard */}
          {plan && (
            <div className="rounded-3xl studio-glass-elevated p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-amber-300 font-semibold uppercase tracking-wider">
                    {t('Official Screenplay & Storyboard', 'চিত্রনাট্য ও স্টোরিবোর্ড প্রস্তুত')}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                    {plan.movieTitleBn}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">{plan.loglineBn}</p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateAllVoices}
                  disabled={generatingVoices}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/25 disabled:opacity-60 transition"
                >
                  {generatingVoices ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {generatingVoices
                      ? t('Generating Voices...', 'ভয়েস তৈরি হচ্ছে...')
                      : t('Generate All Scene Voices', 'সব দৃশ্যের ভয়েস বানান')}
                  </span>
                </button>
              </div>

              {plan.characters?.length > 0 && (
                <div className="space-y-2.5 border-t border-white/10 pt-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    {t(
                      'Character Appearance & Outfit Lock',
                      'চরিত্রের চেহারা ও পোশাক কনসিসটেন্সি শিট'
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {plan.characters.map((c, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl bg-black/45 border border-amber-400/15 p-3 text-xs space-y-1"
                      >
                        <div className="font-bold text-white">
                          {c.name} · <span className="text-amber-300 font-normal">{c.roleBn}</span>
                        </div>
                        <div className="text-slate-400">
                          {t('Appearance:', 'চেহারা:')} {c.appearanceLock}
                        </div>
                        <div className="text-slate-400">
                          {t('Outfit:', 'পোশাক:')} {c.outfitLock}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3 border-t border-white/10 pt-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  {t(
                    `Scene Storyboard (${plan.scenes.length} Scenes)`,
                    `দৃশ্য তালিকা (${plan.scenes.length}টি দৃশ্য)`
                  )}
                </div>
                {plan.scenes.map((sc, idx) => (
                  <div
                    key={sc.sceneNumber}
                    className="rounded-2xl border border-white/12 bg-black/45 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white">
                        {t('Scene', 'দৃশ্য')} {sc.sceneNumber}: {sc.titleBn}
                      </span>
                      <span className="text-[11px] text-amber-200/80 font-mono-tabular">
                        {sc.cameraMovement} · {sc.durationSec}s · {sc.musicMood}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{sc.visualDescriptionBn}</p>

                    <div className="space-y-1">
                      <label className="text-[11px] text-violet-300 font-semibold">
                        {t('Dialogue', 'সংলাপ')} ({sc.speakerName}):
                      </label>
                      <input
                        type="text"
                        value={sc.dialogueBn}
                        onChange={(e) => {
                          const next = [...plan.scenes];
                          next[idx] = {
                            ...sc,
                            dialogueBn: e.target.value,
                            ttsAudioDataUrl: undefined,
                          };
                          setPlan({ ...plan, scenes: next });
                        }}
                        className="w-full min-h-[42px] rounded-xl border border-white/12 bg-black/50 px-3 text-xs text-white focus:border-amber-400/70 focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/10">
                          <Upload className="h-3.5 w-3.5 text-blue-400" />
                          <span>
                            {sc.customImageDataUrl
                              ? t('Change Photo', 'ছবি বদলান')
                              : t('Add Scene Photo', 'দৃশ্যে ছবি দিন')}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => handleSceneImageUpload(idx, e)}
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

                      {sc.ttsAudioDataUrl ? (
                        <audio src={sc.ttsAudioDataUrl} controls className="h-8 max-w-[200px]" />
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          {t(
                            'Voice auto-generated at render',
                            'সিনেমা রেন্ডারের সময় ভয়েস যুক্ত হবে'
                          )}
                        </span>
                      )}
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
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3.5 text-xs text-rose-200 leading-relaxed">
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

          {plan && (
            <button
              type="button"
              onClick={handleRenderMovie}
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
                  ? t('Rendering Full Movie...', 'সম্পূর্ণ সিনেমা তৈরি হচ্ছে...')
                  : t('Export Full Movie (MP4)', 'সব দৃশ্য, ভয়েস ও মিউজিকসহ সিনেমা বানান')}
              </span>
            </button>
          )}

          {!plan && (
            <div className="rounded-2xl studio-glass p-4 text-xs text-slate-300 leading-relaxed flex items-start gap-2.5">
              <Sparkles className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                {t(
                  'First write your story on the left and tap "Generate AI Screenplay & Scenes". Once generated, customize scene visuals/voices and render your complete movie.',
                  'প্রথমে গল্প লিখে "গল্প থেকে চিত্রনাট্য ও দৃশ্য তৈরি করুন" চাপুন। তারপর দৃশ্য ও ভয়েস দেখে সম্পূর্ণ সিনেমা রেন্ডার করুন।'
                )}
              </span>
            </div>
          )}

          {result && <VideoResultCard creation={result} onOpenInEditor={onOpenInEditor} />}
        </div>
      </div>
    </div>
  );
};
