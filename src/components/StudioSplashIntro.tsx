import { motion } from 'motion/react';
import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

interface StudioSplashIntroProps {
  onFinish: () => void;
}

const INTRO_DURATION_MS = 2700;

export const StudioSplashIntro: React.FC<StudioSplashIntroProps> = ({ onFinish }) => {
  const { t } = useLanguage();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, (elapsed / INTRO_DURATION_MS) * 100);
      setProgress(pct);
      if (elapsed < INTRO_DURATION_MS) {
        rafId = requestAnimationFrame(tick);
      } else {
        onFinish();
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onFinish]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center studio-canvas-bg px-6 text-center select-none overflow-hidden"
    >
      {/* Ambient Stage Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="h-[420px] w-[420px] rounded-full bg-gradient-to-tr from-violet-700/30 via-[#e6b85c]/20 to-blue-700/25 blur-[130px]" />
      </div>

      <div className="relative z-10 flex w-full max-w-md flex-col items-center space-y-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.88, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="cinema-frame-corners rounded-3xl border border-[#e6b85c]/35 bg-gradient-to-br from-[#120b29]/95 via-[#070512]/95 to-[#0b1536]/95 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.9),0_0_50px_rgba(139,92,246,0.28)]"
        >
          <img
            src="/assets/aistudio/file_000000004aec8211a7543513d5d2e4df_bfc80fc0.png"
            alt="AI MOVIE STUDIO"
            referrerPolicy="no-referrer"
            className="h-44 w-auto max-w-[280px] sm:h-52 sm:max-w-[320px] rounded-2xl object-contain"
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-2"
        >
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            AI MOVIE <span className="cinema-gold-gradient-text">STUDIO</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            {t(
              'Hollywood-Grade AI Cinema & Video Production Studio',
              'হলিউড মানের AI সিনেমা ও ভিডিও প্রোডাকশন স্টুডিও'
            )}
          </p>
        </motion.div>

        {/* Smooth Auto-Enter Progress */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.35 }}
          className="w-full max-w-[260px] space-y-3"
        >
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#e6b85c] via-violet-500 to-blue-500"
              style={{ width: `${progress}%` }}
            />
          </div>

          <button
            type="button"
            onClick={onFinish}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#e6b85c]/30 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-amber-100 transition hover:border-[#e6b85c]/65 hover:bg-white/[0.1]"
          >
            <span>{t('Enter Studio', 'স্টুডিওতে প্রবেশ করুন')}</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#e6b85c]" />
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
};
