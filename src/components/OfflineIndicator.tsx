import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:right-auto z-40 flex max-w-sm items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-amber-950 dark:text-amber-200 shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
      <span>Mode Offline — Materi &amp; simulator berjalan penuh dari cache lokal.</span>
    </div>
  );
}
