import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../lib/i18n';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { t } = useLanguage();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl cinema-gold-cta px-3.5 py-2 text-xs font-bold text-white transition active:scale-[0.98] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        <span>{t('Install App', 'অ্যাপ ইনস্টল')}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#e6b85c]/30 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-[#e6b85c]/55 hover:bg-white/[0.08] active:scale-[0.98] whitespace-nowrap shrink-0"
      >
        <Smartphone className="h-4 w-4 text-[#e6b85c]" />
        <span className="hidden sm:inline">{t('Install App', 'অ্যাপ ইনস্টল')}</span>
        <span className="sm:hidden">{t('Install', 'ইনস্টল')}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl studio-glass-elevated p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-lg font-bold text-white">
                {t('Install on Your Phone', 'মোবাইলে ইনস্টল করুন')}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white"
                aria-label={t('Close', 'বন্ধ করুন')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-300 leading-relaxed">
                <li>
                  {t(
                    '1. Tap the Share icon in Safari’s bottom toolbar.',
                    '১. Safari ব্রাউজারের নিচের Share আইকনে ট্যাপ করুন।'
                  )}
                </li>
                <li>
                  {t(
                    '2. Scroll down and tap Add to Home Screen.',
                    '২. নিচে স্ক্রল করে Add to Home Screen বেছে নিন।'
                  )}
                </li>
                <li>
                  {t(
                    '3. Tap Add in the top-right corner to install the app icon.',
                    '৩. উপরের ডানদিকে Add চাপলে অ্যাপটি ইনস্টল হয়ে যাবে।'
                  )}
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-300 leading-relaxed">
                <li>
                  {t(
                    '1. Tap the ⋮ (Menu) icon at the top-right of Android Chrome.',
                    '১. Android Chrome-এর উপরের ডানদিকে ⋮ (মেনু) আইকনে ট্যাপ করুন।'
                  )}
                </li>
                <li>
                  {t(
                    '2. Tap Add to Home screen or Install app.',
                    '২. Add to Home screen অথবা Install app-এ ট্যাপ করুন।'
                  )}
                </li>
                <li>
                  {t(
                    '3. Confirm Install to launch AI MOVIE STUDIO like a native app with offline caching.',
                    '৩. Install নিশ্চিত করলে AI MOVIE STUDIO সরাসরি অ্যাপের মতো চলবে।'
                  )}
                </li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 py-2.5 text-sm font-semibold text-white"
            >
              {t('Got it', 'বুঝেছি')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
