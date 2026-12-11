import React, { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  Captions,
  Clapperboard,
  Film,
  Flame,
  FolderHeart,
  Image as ImageIcon,
  Laugh,
  Mic,
  Play,
  Plus,
  Scissors,
  Sparkles,
  Swords,
  UserPlus,
  Wand2,
} from 'lucide-react';
import { LanguageSwitcher, useLanguage } from '../lib/i18n';
import type { AIModelStatus, DailyGoalStats, SavedCreation, StudioPageId } from '../types/studio';

interface HomeHubProps {
  onNavigate: (page: StudioPageId, prefillPrompt?: string) => void;
  dailyStats: DailyGoalStats;
  models: AIModelStatus[];
  creations: SavedCreation[];
  creationsCount: number;
  charactersCount: number;
  onOpenInEditor: (creation: SavedCreation) => void;
  onOpenCreations: () => void;
}

const STUDIO_LAUNCHER_TOOLS: Array<{
  id: StudioPageId;
  titleEn: string;
  titleBn: string;
  icon: React.FC<{ className?: string }>;
  accentClass: string;
}> = [
  {
    id: 'story-to-movie',
    titleEn: 'Story to Movie',
    titleBn: 'গল্প থেকে মুভি',
    icon: BookOpen,
    accentClass: 'text-[#e6b85c]',
  },
  {
    id: 'movie-maker',
    titleEn: 'AI Movie Maker',
    titleBn: 'AI মুভি মেকার',
    icon: Clapperboard,
    accentClass: 'text-violet-300',
  },
  {
    id: 'text-to-video',
    titleEn: 'AI Generator',
    titleBn: 'AI জেনারেটর',
    icon: Wand2,
    accentClass: 'text-blue-300',
  },
  {
    id: 'image-to-video',
    titleEn: 'Photo to Video',
    titleBn: 'ছবি থেকে ভিডিও',
    icon: ImageIcon,
    accentClass: 'text-indigo-300',
  },
  {
    id: 'editor',
    titleEn: 'Video Editor',
    titleBn: 'ভিডিও এডিটর',
    icon: Scissors,
    accentClass: 'text-sky-300',
  },
  {
    id: 'characters',
    titleEn: 'AI Character',
    titleBn: 'চরিত্র নির্মাতা',
    icon: UserPlus,
    accentClass: 'text-emerald-300',
  },
  {
    id: 'funny',
    titleEn: 'Funny Video',
    titleBn: 'ফানি ভিডিও',
    icon: Laugh,
    accentClass: 'text-amber-300',
  },
  {
    id: 'drama',
    titleEn: 'Drama Studio',
    titleBn: 'নাটক স্টুডিও',
    icon: Film,
    accentClass: 'text-rose-300',
  },
  {
    id: 'action',
    titleEn: 'Action Studio',
    titleBn: 'অ্যাকশন স্টুডিও',
    icon: Swords,
    accentClass: 'text-cyan-300',
  },
  {
    id: 'drama',
    titleEn: 'AI dialogue scene',
    titleBn: 'AI সংলাপ দৃশ্য',
    icon: Sparkles,
    accentClass: 'text-fuchsia-300',
  },
  {
    id: 'editor',
    titleEn: 'Voice & Captions',
    titleBn: 'ভয়েস ও ক্যাপশন',
    icon: Captions,
    accentClass: 'text-violet-200',
  },
  {
    id: 'creations',
    titleEn: 'My Creations',
    titleBn: 'আমার প্রজেক্ট',
    icon: FolderHeart,
    accentClass: 'text-[#e6b85c]',
  },
];

const TRENDING_STARTERS: Array<{
  page: StudioPageId;
  categoryEn: string;
  categoryBn: string;
  titleEn: string;
  titleBn: string;
  promptEn: string;
  promptBn: string;
  metaEn: string;
  metaBn: string;
  gradient: string;
}> = [
  {
    page: 'text-to-video',
    categoryEn: 'AI Video · Cinematic',
    categoryBn: 'AI ভিডিও · সিনেমাটিক',
    titleEn: 'Golden Dawn Over Misty Peaks',
    titleBn: 'কুয়াশাচ্ছন্ন পাহাড়ে সোনালি সূর্যোদয়',
    promptEn:
      'Cinematic wide drone shot gliding above misty emerald mountain peaks at golden sunrise, warm sunbeams piercing clouds, ultra realistic film grain',
    promptBn:
      'ভোরের সোনালি রোদে কুয়াশাচ্ছন্ন সবুজ পাহাড়ের ওপর দিয়ে ড্রোন উড়ে যাচ্ছে, মেঘ ভেদ করে সূর্যের আলো পড়ছে, সিনেমাটিক দৃশ্য',
    metaEn: 'Text to Video · LTX-Video',
    metaBn: 'Text to Video · LTX-Video',
    gradient: 'from-amber-500/20 via-violet-600/15 to-indigo-950/60',
  },
  {
    page: 'action',
    categoryEn: 'Action Movie · Thriller',
    categoryBn: 'অ্যাকশন মুভি · থ্রিলার',
    titleEn: 'Midnight Rooftop Showdown',
    titleBn: 'মধ্যরাতের ছাদে অ্যাকশন লড়াই',
    promptEn:
      'On a rain-slicked neon rooftop at midnight, a lone hero faces off against cyber-mercenaries in a high-intensity martial arts clash.',
    promptBn:
      'মধ্যরাতের বৃষ্টির মধ্যে শহরের নিয়ন-আলো ছাদে এক সাহসী নায়ক অশুভ বাহিনীর মুখোমুখি হয়।',
    metaEn: 'AI Action Studio',
    metaBn: 'AI Action Studio',
    gradient: 'from-blue-600/25 via-indigo-700/15 to-slate-950/70',
  },
  {
    page: 'drama',
    categoryEn: 'Drama Studio · Emotional',
    categoryBn: 'ড্রামা স্টুডিও · আবেগপূর্ণ',
    titleEn: 'The Last Train Home',
    titleBn: 'বাড়ি ফেরার শেষ ট্রেন',
    promptEn:
      'An elderly father waits quietly at a misty railway platform holding a handmade gift while reminiscing about his son returning home.',
    promptBn:
      'একজন বৃদ্ধ বাবা কুয়াশাচ্ছন্ন রেলস্টেশনে ছেলের অপেক্ষায় বসে পুরনো দিনের স্মৃতি মনে করছেন।',
    metaEn: 'AI Drama Studio',
    metaBn: 'AI Drama Studio',
    gradient: 'from-rose-600/20 via-purple-700/15 to-slate-950/70',
  },
  {
    page: 'funny',
    categoryEn: 'Funny Video · Viral Skit',
    categoryBn: 'ফানি ভিডিও · ভাইরাল স্কিট',
    titleEn: 'The Cat Who Became Office Boss',
    titleBn: 'অফিসের নতুন বস যখন এক দুষ্টু বিড়াল',
    promptEn:
      'A pompous orange cat wearing a tiny suit conducts a chaotic Monday morning office meeting with bewildered employees.',
    promptBn:
      'স্যুট-টাই পরা এক গম্ভীর বিড়াল অফিসের মিটিংয়ে বসে কর্মীদের কাজের হিসাব নিচ্ছে আর সবাই অবাক হয়ে দেখছে।',
    metaEn: 'AI Funny Video',
    metaBn: 'AI Funny Video',
    gradient: 'from-violet-600/25 via-fuchsia-600/15 to-slate-950/70',
  },
];

export const HomeHub: React.FC<HomeHubProps> = ({
  onNavigate,
  dailyStats,
  creations,
  creationsCount,
  charactersCount,
  onOpenInEditor,
  onOpenCreations,
}) => {
  const { lang, t } = useLanguage();
  const dailyVideoTarget = 25;
  const videoPct = Math.min(100, Math.round((dailyStats.videoCount / dailyVideoTarget) * 100));
  const recentProjects = useMemo(() => creations.slice(0, 4), [creations]);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* 1. Compact Studio Control Strip + Language Switcher */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-lg sm:text-2xl font-extrabold text-white">
              {t('Create Your AI Movie', 'আপনার AI মুভি স্টুডিও')}
            </h1>
            <p className="text-xs text-slate-400">
              {t(
                'Select any studio tool below to begin generating videos and films.',
                'ভিডিও বা সিনেমা তৈরি করতে নিচের যেকোনো ফিচারে ট্যাপ করুন।'
              )}
            </p>
          </div>
          <LanguageSwitcher compact />
        </div>

        {/* Top Dual Side-by-Side Primary Action Cards (Matching Launcher Layout) */}
        <div className="grid grid-cols-12 gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => onNavigate('story-to-movie')}
            className="col-span-7 sm:col-span-7 cinema-gold-cta group flex min-h-[76px] sm:min-h-[88px] items-center justify-center gap-3 rounded-2xl px-4 py-3 text-white transition active:scale-[0.98]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/25 border border-white/25 text-white transition group-hover:scale-105">
              <Plus className="h-6 w-6 stroke-[2.6]" />
            </span>
            <div className="text-left min-w-0">
              <div className="text-sm sm:text-base font-extrabold leading-tight truncate">
                {t('New Movie', 'নতুন সিনেমা')}
              </div>
              <div className="text-[11px] text-amber-100/85 truncate">
                {t('Story & AI Video', 'গল্প ও AI ভিডিও')}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('image-to-video')}
            className="col-span-5 sm:col-span-5 studio-glass-elevated group flex min-h-[76px] sm:min-h-[88px] items-center justify-center gap-2.5 rounded-2xl px-3 sm:px-4 py-3 text-white transition hover:border-[#e6b85c]/55 active:scale-[0.98]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 border border-violet-400/30 text-[#e6b85c] transition group-hover:scale-105">
              <ImageIcon className="h-5 w-5" />
            </span>
            <div className="text-left min-w-0 hidden xs:block sm:block">
              <div className="text-xs sm:text-sm font-bold leading-tight truncate">
                {t('Photo Video', 'ছবি ভিডিও')}
              </div>
              <div className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                {t('Animate', 'অ্যানিমেট')}
              </div>
            </div>
          </button>
        </div>

        {/* 2. Clean 3-Column Icon + Short Label Launcher Grid (Side-by-Side just like Screenshot) */}
        <div className="rounded-3xl studio-glass p-4 sm:p-6">
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-x-2 gap-y-5 sm:gap-5">
            {STUDIO_LAUNCHER_TOOLS.map((tool, index) => {
              const Icon = tool.icon;
              return (
                <button
                  key={`${tool.id}-${index}`}
                  type="button"
                  onClick={() => onNavigate(tool.id)}
                  className="group flex min-h-[86px] flex-col items-center justify-start gap-2 rounded-2xl p-2 text-center transition hover:bg-white/[0.06] active:scale-95"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] transition duration-200 group-hover:-translate-y-0.5 group-hover:border-[#e6b85c]/45 group-hover:bg-violet-600/20 group-hover:shadow-[0_0_20px_rgba(139,92,246,0.35)]">
                    <Icon className={`h-6 w-6 ${tool.accentClass}`} />
                  </div>
                  <span className="text-[11.5px] sm:text-xs font-medium leading-tight text-slate-100 group-hover:text-[#f8e3a3] line-clamp-2 max-w-[100px]">
                    {lang === 'bn' ? tool.titleBn : tool.titleEn}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Quick Production Overview Strip (Compact 3-Col Side-by-Side) */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-2xl studio-glass p-3 sm:p-4">
          <div className="text-[10px] sm:text-xs text-slate-400 truncate">
            {t('Daily Target', 'আজকের কাজ')}
          </div>
          <div className="mt-0.5 text-sm sm:text-lg font-bold text-white font-mono-tabular">
            {dailyStats.videoCount}/{dailyVideoTarget}{' '}
            <span className="text-[10px] sm:text-xs text-[#e6b85c]">({videoPct}%)</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('creations')}
          className="rounded-2xl studio-glass p-3 sm:p-4 text-left hover:border-[#e6b85c]/40 transition"
        >
          <div className="text-[10px] sm:text-xs text-slate-400 truncate">
            {t('Saved Files', 'সেভ করা ফাইল')}
          </div>
          <div className="mt-0.5 text-sm sm:text-lg font-bold text-white font-mono-tabular">
            {creationsCount} {t('Videos', 'টি')}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('characters')}
          className="rounded-2xl studio-glass p-3 sm:p-4 text-left hover:border-violet-400/40 transition"
        >
          <div className="text-[10px] sm:text-xs text-slate-400 truncate">
            {t('Cast Roster', 'চরিত্র সংখ্যা')}
          </div>
          <div className="mt-0.5 text-sm sm:text-lg font-bold text-white font-mono-tabular">
            {charactersCount} {t('Cast', 'জন')}
          </div>
        </button>
      </section>

      {/* 4. Trending AI Creation Concepts (Side-by-Side Grid) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="h-4.5 w-4.5 text-[#e6b85c]" />
            <h2 className="text-lg sm:text-xl font-bold text-white">
              {t('Trending AI Creation Concepts', 'ট্রেন্ডিং AI ক্রিয়েশন আইডিয়া')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('editor')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 hover:text-white"
          >
            <Mic className="h-3.5 w-3.5" />
            <span>{t('Record & Edit', 'রেকর্ড ও এডিট')}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {TRENDING_STARTERS.map((starter, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() =>
                onNavigate(starter.page, lang === 'bn' ? starter.promptBn : starter.promptEn)
              }
              className={`studio-card-3d group rounded-2xl border border-white/10 bg-gradient-to-br ${starter.gradient} p-3.5 sm:p-4 text-left flex flex-col justify-between`}
            >
              <div>
                <div className="text-[10px] sm:text-[11px] font-medium text-slate-300 truncate">
                  {lang === 'bn' ? starter.categoryBn : starter.categoryEn}
                </div>
                <h3 className="mt-1.5 text-sm font-bold text-white group-hover:text-[#f8e3a3] transition-colors leading-snug">
                  {lang === 'bn' ? starter.titleBn : starter.titleEn}
                </h3>
                <p className="mt-1.5 text-[11px] text-slate-300/90 line-clamp-2 leading-relaxed">
                  {lang === 'bn' ? starter.promptBn : starter.promptEn}
                </p>
              </div>

              <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] sm:text-[11px] text-[#e6b85c]">
                <span className="truncate">{lang === 'bn' ? starter.metaBn : starter.metaEn}</span>
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 5. Recent Projects (Real Saved IndexedDB Creations) */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              {t('Recent Projects', 'সাম্প্রতিক প্রজেক্টসমূহ')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenCreations}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#e6b85c]/30 bg-white/[0.04] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#e6b85c]/60 hover:bg-white/[0.08] whitespace-nowrap"
          >
            <span>{t('All Creations', 'সব কাজ দেখুন')}</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#e6b85c]" />
          </button>
        </div>

        {recentProjects.length === 0 ? (
          <div className="rounded-2xl studio-glass p-7 text-center space-y-2.5">
            <Film className="h-8 w-8 text-[#e6b85c]/75 mx-auto" />
            <div className="text-sm font-bold text-white">
              {t('No recent projects on this device yet', 'এখনো কোনো সাম্প্রতিক প্রজেক্ট নেই')}
            </div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {t(
                'Generate your first AI video or full Story-to-Movie film and it will appear right here for instant HD MP4 download.',
                'প্রথম AI ভিডিও বা সিনেমা তৈরি করলেই সেটি এখানে দ্রুত প্রিভিউ ও MP4 ডাউনলোডের জন্য দেখা যাবে।'
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {recentProjects.map((item) => (
              <div
                key={item.id}
                className="studio-card-3d rounded-2xl studio-glass overflow-hidden flex flex-col justify-between"
              >
                <button
                  type="button"
                  onClick={onOpenCreations}
                  className="relative h-32 sm:h-36 w-full bg-[#090616] overflow-hidden text-left group"
                >
                  {item.thumbnailDataUrl ? (
                    <img
                      src={item.thumbnailDataUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-900/40 to-blue-950/60">
                      <Film className="h-8 w-8 text-violet-300" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                  <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] sm:text-[11px] text-slate-200 font-mono-tabular">
                    <span>
                      {item.aspectRatio} · {item.resolution}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Play className="h-3 w-3 text-[#e6b85c]" />
                      {Math.round(item.durationSec)}s
                    </span>
                  </div>
                </button>

                <div className="p-3 space-y-2">
                  <div className="truncate text-xs sm:text-sm font-bold text-white">{item.title}</div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenCreations()}
                      className="flex-1 min-h-[34px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-semibold text-white transition"
                    >
                      {t('Download', 'ডাউনলোড')}
                    </button>
                    {(item.type === 'video' || item.type === 'movie') && (
                      <button
                        type="button"
                        onClick={() => onOpenInEditor(item)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] text-violet-300 hover:bg-white/10"
                        aria-label={t('Edit in Video Editor', 'এডিটরে খুলুন')}
                      >
                        <Scissors className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
