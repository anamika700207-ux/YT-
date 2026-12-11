import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Globe } from 'lucide-react';

export type AppLanguage = 'en' | 'bn';

const STORAGE_KEY = 'ai-movie-studio-lang';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: (en: string, bn: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (en) => en,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'bn' || saved === 'en') return saved;
    } catch {
      // Ignore storage failures in private iframes
    }
    return 'en';
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage failures
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
  }, []);

  const t = useCallback(
    (en: string, bn: string) => (lang === 'bn' ? bn : en),
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export const LanguageSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang, setLang } = useLanguage();

  return (
    <div
      role="group"
      aria-label="Language switcher"
      className="inline-flex items-center gap-1 rounded-xl border border-[#e6b85c]/25 bg-[#0e091f]/85 p-1 shadow-inner"
    >
      <Globe className="ml-1.5 h-3.5 w-3.5 text-[#e6b85c] shrink-0" />
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
          lang === 'en'
            ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-900/50'
            : 'text-slate-300 hover:text-white'
        }`}
      >
        {compact ? 'EN' : 'English'}
      </button>
      <button
        type="button"
        onClick={() => setLang('bn')}
        className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
          lang === 'bn'
            ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm shadow-violet-900/50'
            : 'text-slate-300 hover:text-white'
        }`}
      >
        বাংলা
      </button>
    </div>
  );
};
