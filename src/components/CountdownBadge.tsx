'use client';

import { useEffect, useState } from 'react';
import { Clock, Lock } from 'lucide-react';
import { formatCountdownParts, formatDeadlineShort } from '@/lib/scoring';

export function CountdownBadge({
  lockAt,
  tone = 'light',
}: {
  lockAt: string;
  tone?: 'light' | 'dark';
}) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    const init = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(init);
      clearInterval(id);
    };
  }, [lockAt]);

  if (nowMs === null) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-bold st-num whitespace-nowrap"
        style={
          tone === 'dark'
            ? { background: 'rgba(255,255,255,0.12)', color: '#F3F6FA' }
            : { background: 'var(--sealed-bg)', color: 'var(--sealed-fg)' }
        }
      >
        <Clock size={12} aria-hidden="true" />
        <span>Locks {formatDeadlineShort(lockAt)}</span>
      </span>
    );
  }

  const parts = formatCountdownParts(lockAt, nowMs);
  const style =
    tone === 'dark'
      ? parts.urgent
        ? { background: 'var(--dispute-bg)', color: 'var(--dispute-fg)' }
        : { background: 'rgba(255,255,255,0.14)', color: '#F3F6FA' }
      : parts.locked
        ? { background: 'var(--brand-soft)', color: 'var(--brand-text)' }
        : parts.urgent
          ? { background: 'var(--dispute-bg)', color: 'var(--dispute-fg)' }
          : { background: 'var(--sealed-bg)', color: 'var(--sealed-fg)' };

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-extrabold st-num whitespace-nowrap"
      style={style}
    >
      {parts.locked ? <Lock size={12} aria-hidden="true" /> : <Clock size={12} aria-hidden="true" />}
      <span>{parts.locked ? 'Locked' : parts.label}</span>
    </span>
  );
}
