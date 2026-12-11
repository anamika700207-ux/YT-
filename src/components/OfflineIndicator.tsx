import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useLanguage } from '../lib/i18n';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { t } = useLanguage();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-24 md:bottom-5 left-4 right-4 md:right-auto md:max-w-sm z-40 flex items-center gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-950/90 px-4 py-2.5 text-xs font-medium text-amber-100 shadow-xl backdrop-blur-md">
      <WifiOff className="h-4 w-4 shrink-0 text-amber-400" />
      <span>
        {t(
          'Offline Mode — Saved creations and the local video editor remain available.',
          'অফলাইন মোড — সংরক্ষিত কাজ ও ভিডিও এডিটর এখনো ব্যবহার করা যাবে।'
        )}
      </span>
    </div>
  );
};
