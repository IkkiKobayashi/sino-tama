'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';

function subscribe(cb: () => void) {
  if (typeof window === 'undefined') return () => undefined;
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

export function PwaBanner() {
  const isOnline = useSyncExternalStore(
    subscribe,
    () => (typeof navigator === 'undefined' ? true : navigator.onLine),
    () => true
  );

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  if (isOnline) return null;

  return (
    <div role="status" className="mb-3 rounded-xl border border-[var(--sealed-line)] bg-[var(--sealed-bg)] px-3.5 py-2 text-[12.5px] font-bold text-[var(--sealed-fg)] flex items-center gap-2">
      <WifiOff size={15} className="shrink-0" aria-hidden="true" />
      <span>Offline ka ngayon. Reconnect before submitting picks or votes.</span>
    </div>
  );
}
