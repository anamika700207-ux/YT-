import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Clapperboard, FolderHeart, Home, Scissors, Sparkles } from 'lucide-react';
import { HomeHub } from './components/HomeHub';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StudioSplashIntro } from './components/StudioSplashIntro';
import { CharacterCreatorStudio } from './components/studios/CharacterCreatorStudio';
import { GenreStudio } from './components/studios/GenreStudio';
import { ImageToVideoStudio } from './components/studios/ImageToVideoStudio';
import { MyCreationsStudio } from './components/studios/MyCreationsStudio';
import { StoryToMovieStudio } from './components/studios/StoryToMovieStudio';
import { TextToVideoStudio } from './components/studios/TextToVideoStudio';
import { VideoEditorStudio } from './components/studios/VideoEditorStudio';
import { fetchModels } from './lib/api';
import { getTodayGoalStats, listCharacters, listCreations } from './lib/db';
import { LanguageSwitcher, useLanguage } from './lib/i18n';
import type {
  AIModelStatus,
  DailyGoalStats,
  SavedCharacter,
  SavedCreation,
  StudioPageId,
  VideoRenderSettings,
} from './types/studio';

const FALLBACK_MODELS: AIModelStatus[] = [
  {
    id: 'hf-ltx-video',
    name: 'Lightricks/LTX-Video (Free HF Space)',
    banglaName: 'LTX-Video (বিনামূল্যের Hugging Face AI ভিডিও)',
    provider: 'Hugging Face Free Space',
    category: 'video',
    engineMode: 'real-ai-model',
    isFreeOpenSource: true,
    supportsTextToVideo: true,
    supportsImageToVideo: true,
    supportedResolutions: ['480p', '720p', '1080p', '2K', '4K'],
    maxClipSeconds: 5,
    descriptionBn:
      'Real open-source diffusion AI video model hosted on Hugging Face Free Space.',
    requirementsBn: 'Free · No token or paid credits needed.',
    available: true,
    statusMessageBn: 'Ready',
  },
  {
    id: 'studio-motion-renderer',
    name: 'Studio Motion & AI Voice Composer',
    banglaName: 'Studio Motion & AI Voice Composer',
    provider: 'Built-in (Gemini Script/TTS + Browser Motion Composer)',
    category: 'composer',
    engineMode: 'studio-motion-renderer',
    isFreeOpenSource: true,
    supportsTextToVideo: true,
    supportsImageToVideo: true,
    supportedResolutions: ['480p', '720p', '1080p'],
    maxClipSeconds: 1800,
    descriptionBn:
      'Combines your photos or storyboards with Gemini AI voiceover, subtitles, and background music.',
    requirementsBn: 'Ready',
    available: true,
    statusMessageBn: 'Ready',
  },
];

export default function App() {
  const { t } = useLanguage();
  const [showIntro, setShowIntro] = useState(true);
  const [activePage, setActivePage] = useState<StudioPageId>('home');
  const [models, setModels] = useState<AIModelStatus[]>(FALLBACK_MODELS);
  const [creations, setCreations] = useState<SavedCreation[]>([]);
  const [characters, setCharacters] = useState<SavedCharacter[]>([]);
  const [dailyStats, setDailyStats] = useState<DailyGoalStats>({
    dateKey: '',
    videoCount: 0,
    totalSeconds: 0,
  });
  const [editorClipToLoad, setEditorClipToLoad] = useState<SavedCreation | null>(null);
  const [starterPromptSeed, setStarterPromptSeed] = useState<{
    key: number;
    page: StudioPageId;
    text: string;
  } | null>(null);

  const [renderSettings, setRenderSettings] = useState<VideoRenderSettings>({
    aspectRatio: '9:16',
    customWidthRatio: 16,
    customHeightRatio: 9,
    resolution: '720p',
    modelId: 'hf-ltx-video',
    lowRamMode: false,
  });

  const refreshLocalData = useCallback(async () => {
    try {
      const [cList, chList, stats] = await Promise.all([
        listCreations(),
        listCharacters(),
        getTodayGoalStats(),
      ]);
      setCreations(cList);
      setCharacters(chList);
      setDailyStats(stats);
    } catch {
      // IndexedDB unavailable in private iframe fallback
    }
  }, []);

  useEffect(() => {
    refreshLocalData();
    fetchModels()
      .then((list) => {
        if (list.length > 0) setModels(list);
      })
      .catch(() => {});
  }, [refreshLocalData]);

  const handleNavigate = (page: StudioPageId, prefillPrompt?: string) => {
    if (prefillPrompt) {
      setStarterPromptSeed({ key: Date.now(), page, text: prefillPrompt });
    }
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreationSaved = () => {
    refreshLocalData();
  };

  const handleOpenInEditor = (creation: SavedCreation) => {
    setEditorClipToLoad(creation);
    handleNavigate('editor');
  };

  const handleOpenCreationPreview = () => {
    handleNavigate('creations');
  };

  const handleFinishIntro = useCallback(() => {
    setShowIntro(false);
  }, []);

  return (
    <div className="relative min-h-screen studio-canvas-bg text-slate-100 flex flex-col overflow-x-hidden">
      <AnimatePresence>
        {showIntro && <StudioSplashIntro key="studio-splash-intro" onFinish={handleFinishIntro} />}
      </AnimatePresence>

      {/* Subtle Ambient Animated Stage Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="cinema-stage-aurora absolute -top-36 left-1/4 h-96 w-96 rounded-full bg-violet-700/18 blur-[120px]" />
        <div className="cinema-stage-aurora absolute top-1/3 -right-24 h-80 w-80 rounded-full bg-blue-700/16 blur-[120px]" />
        <div className="cinema-stage-aurora absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-[#e6b85c]/10 blur-[130px]" />
      </div>

      {/* Top Bar Contract: 3 clean zones, compact 56px height, existing AI MOVIE STUDIO logo preserved */}
      <header className="sticky top-0 z-30 h-14 border-b border-[#e6b85c]/15 bg-[#05040a]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6">
          {/* Zone 1: Brand with exact user logo */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 group"
          >
            <img
              src="/assets/aistudio/file_000000004aec8211a7543513d5d2e4df_bfc80fc0.png"
              alt="AI MOVIE STUDIO"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-xl object-cover border border-[#e6b85c]/40 shadow-md shadow-violet-950/60 transition group-hover:border-[#e6b85c]"
            />
            <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
              AI MOVIE <span className="cinema-gold-gradient-text">STUDIO</span>
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Nav */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            {[
              { id: 'home' as StudioPageId, label: t('Home', 'হোম'), match: activePage === 'home' },
              {
                id: 'story-to-movie' as StudioPageId,
                label: t('Movie Studio', 'মুভি স্টুডিও'),
                match: activePage === 'story-to-movie' || activePage === 'movie-maker',
              },
              {
                id: 'text-to-video' as StudioPageId,
                label: t('AI Video', 'AI ভিডিও'),
                match: activePage === 'text-to-video' || activePage === 'image-to-video',
              },
              {
                id: 'editor' as StudioPageId,
                label: t('Video Editor', 'ভিডিও এডিটর'),
                match: activePage === 'editor',
              },
              {
                id: 'creations' as StudioPageId,
                label: t('My Creations', 'আমার কাজ'),
                match: activePage === 'creations',
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-white ${
                  item.match ? 'text-white font-semibold' : ''
                }`}
              >
                {item.label}
                {item.match && (
                  <span className="absolute -bottom-1 left-0 right-0 h-0.5 rounded-full bg-gradient-to-r from-[#e6b85c] via-violet-400 to-blue-400" />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 pt-5 pb-28 md:pb-14">
        {activePage !== 'home' && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/12 bg-[#120d26]/80 px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:border-[#e6b85c]/40 hover:bg-[#191233]"
            >
              <ArrowLeft className="h-4 w-4 text-[#e6b85c]" />
              <span>{t('Back to Production Hub', 'স্টুডিও হোমে ফিরুন')}</span>
            </button>

            <LanguageSwitcher compact />
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={activePage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activePage === 'home' && (
              <HomeHub
                onNavigate={handleNavigate}
                dailyStats={dailyStats}
                models={models}
                creations={creations}
                creationsCount={creations.length}
                charactersCount={characters.length}
                onOpenInEditor={handleOpenInEditor}
                onOpenCreations={handleOpenCreationPreview}
              />
            )}

            {activePage === 'movie-maker' && (
              <StoryToMovieStudio
                modeTitle={t(
                  'AI Movie Maker — Full Cinema Production',
                  'AI Movie Maker — পূর্ণাঙ্গ সিনেমা প্রোডাকশন'
                )}
                settings={renderSettings}
                onSettingsChange={setRenderSettings}
                models={models}
                characters={characters}
                initialStory={
                  starterPromptSeed?.page === 'movie-maker' ? starterPromptSeed.text : undefined
                }
                onCreationSaved={handleCreationSaved}
                onOpenInEditor={handleOpenInEditor}
              />
            )}

            {activePage === 'story-to-movie' && (
              <StoryToMovieStudio
                settings={renderSettings}
                onSettingsChange={setRenderSettings}
                models={models}
                characters={characters}
                initialStory={
                  starterPromptSeed?.page === 'story-to-movie' ? starterPromptSeed.text : undefined
                }
                onCreationSaved={handleCreationSaved}
                onOpenInEditor={handleOpenInEditor}
              />
            )}

            {(activePage === 'funny' || activePage === 'drama' || activePage === 'action') && (
              <GenreStudio
                studioType={activePage}
                settings={renderSettings}
                onSettingsChange={setRenderSettings}
                models={models}
                characters={characters}
                initialIdea={
                  starterPromptSeed?.page === activePage ? starterPromptSeed.text : undefined
                }
                onCreationSaved={handleCreationSaved}
                onOpenInEditor={handleOpenInEditor}
              />
            )}

            {activePage === 'image-to-video' && (
              <ImageToVideoStudio
                settings={renderSettings}
                onSettingsChange={setRenderSettings}
                models={models}
                characters={characters}
                onCreationSaved={handleCreationSaved}
                onOpenInEditor={handleOpenInEditor}
              />
            )}

            {activePage === 'text-to-video' && (
              <TextToVideoStudio
                settings={renderSettings}
                onSettingsChange={setRenderSettings}
                models={models}
                initialPrompt={
                  starterPromptSeed?.page === 'text-to-video' ? starterPromptSeed.text : undefined
                }
                onCreationSaved={handleCreationSaved}
                onOpenInEditor={handleOpenInEditor}
              />
            )}

            {activePage === 'characters' && (
              <CharacterCreatorStudio
                characters={characters}
                onCharactersChanged={refreshLocalData}
              />
            )}

            {activePage === 'editor' && (
              <VideoEditorStudio
                settings={renderSettings}
                onSettingsChange={setRenderSettings}
                models={models}
                creations={creations}
                initialCreation={editorClipToLoad}
                onCreationSaved={handleCreationSaved}
              />
            )}

            {activePage === 'creations' && (
              <MyCreationsStudio
                creations={creations}
                onCreationsChanged={refreshLocalData}
                onOpenInEditor={handleOpenInEditor}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <OfflineIndicator />

      {/* Mobile Floating Navigation Dock with Purple Glow Effect on Active Tab */}
      <div className="md:hidden fixed bottom-3 left-3 right-3 z-40 pb-safe pointer-events-none">
        <nav
          aria-label={t('Primary mobile navigation', 'প্রধান মোবাইল নেভিগেশন')}
          className="pointer-events-auto mx-auto max-w-md rounded-2xl border border-[#e6b85c]/25 bg-[#0a0717]/92 backdrop-blur-2xl shadow-[0_14px_40px_rgba(0,0,0,0.85),0_0_24px_rgba(139,92,246,0.22)] px-2 py-1.5"
        >
          <div className="grid grid-cols-5 items-center gap-1">
            {[
              { id: 'home' as StudioPageId, label: t('Home', 'হোম'), icon: Home },
              { id: 'story-to-movie' as StudioPageId, label: t('Movie', 'সিনেমা'), icon: Clapperboard },
              { id: 'text-to-video' as StudioPageId, label: t('AI Lab', 'AI ল্যাব'), icon: Sparkles },
              { id: 'editor' as StudioPageId, label: t('Editor', 'এডিটর'), icon: Scissors },
              { id: 'creations' as StudioPageId, label: t('Projects', 'প্রজেক্ট'), icon: FolderHeart },
            ].map((tab) => {
              const Icon = tab.icon;
              const active =
                activePage === tab.id ||
                (tab.id === 'story-to-movie' && activePage === 'movie-maker') ||
                (tab.id === 'text-to-video' && activePage === 'image-to-video');
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavigate(tab.id)}
                  className={`relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition-all duration-200 ${
                    active
                      ? 'bg-violet-600/22 text-white shadow-[0_0_20px_rgba(139,92,246,0.5)] border border-violet-400/45'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon
                    className={`h-4.5 w-4.5 transition-transform duration-200 ${
                      active
                        ? 'text-violet-300 scale-110 drop-shadow-[0_0_10px_rgba(167,139,250,0.95)]'
                        : ''
                    }`}
                  />
                  <span className="truncate max-w-full px-0.5">{tab.label}</span>
                  {active && (
                    <span className="absolute -bottom-0.5 h-0.5 w-5 rounded-full bg-gradient-to-r from-[#e6b85c] to-violet-400" />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
