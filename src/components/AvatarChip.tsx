'use client';

import { Lock } from 'lucide-react';
import { getInitials, getMemberAvatarColor } from '@/lib/scoring';

export function MemberAvatar({
  name,
  size = 32,
  showLock = false,
}: {
  name: string;
  size?: number;
  showLock?: boolean;
}) {
  const palette = getMemberAvatarColor(name);
  const initials = getInitials(name);

  return (
    <span
      className="relative inline-flex items-center justify-center rounded-full font-extrabold shrink-0 select-none"
      style={{
        width: size,
        height: size,
        background: palette.bg,
        color: palette.fg,
        fontSize: Math.max(10, Math.round(size * 0.38)),
        border: '2px solid var(--surface)',
      }}
      title={name}
      aria-label={name}
    >
      {initials}
      {showLock && (
        <span
          className="absolute -bottom-0.5 -right-0.5 inline-flex items-center justify-center rounded-full bg-[#E89B1C] text-[#1C1404]"
          style={{ width: 13, height: 13, border: '1.5px solid var(--surface)' }}
        >
          <Lock size={7} strokeWidth={3} aria-hidden="true" />
        </span>
      )}
    </span>
  );
}

export function AvatarStack({
  names,
  waitingCount = 0,
  size = 26,
  showLock = false,
}: {
  names: string[];
  waitingCount?: number;
  size?: number;
  showLock?: boolean;
}) {
  const shown = names.slice(0, 4);
  const extra = Math.max(0, names.length - shown.length);

  return (
    <div className="flex items-center gap-2 min-w-0">
      <div className="flex items-center -space-x-2 shrink-0">
        {shown.map((name) => (
          <MemberAvatar key={name} name={name} size={size} showLock={showLock} />
        ))}
        {extra > 0 && (
          <span
            className="inline-flex items-center justify-center rounded-full bg-[var(--slate-bg)] text-[var(--ink-2)] text-[10px] font-extrabold"
            style={{ width: size, height: size, border: '2px solid var(--surface)' }}
          >
            +{extra}
          </span>
        )}
      </div>
      <span className="text-[12px] text-[var(--muted)] st-num truncate">
        {names.length} picked
        {waitingCount > 0 ? ` · ${waitingCount} waiting` : ''}
      </span>
    </div>
  );
}
