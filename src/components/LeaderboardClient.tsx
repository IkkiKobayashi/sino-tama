'use client';

import { Crown, Flame, Trophy } from 'lucide-react';
import type { LeaderboardEntry } from '@/lib/types';
import { MemberAvatar } from './AvatarChip';

export function LeaderboardClient({
  leagueName,
  standings,
  currentMemberId,
  shareSlot,
}: {
  leagueName: string;
  standings: LeaderboardEntry[];
  currentMemberId: string;
  shareSlot?: React.ReactNode;
}) {
  const first = standings[0];
  const second = standings[1];
  const third = standings[2];
  const myIndex = standings.findIndex((s) => s.memberId === currentMemberId);
  const me = myIndex >= 0 ? standings[myIndex] : null;
  const gapToFirst = first && me ? Math.max(0, first.points - me.points) : 0;

  return (
    <div className="space-y-4 st-rise max-w-[820px]">
      <div>
        <h1 className="m-0 text-[22px] sm:text-[28px] font-extrabold tracking-[-0.025em] text-[var(--ink)]">
          Barkada scores
        </h1>
        <p className="m-0 mt-0.5 text-[13px] sm:text-[14px] text-[var(--muted)]">
          {leagueName} · +10 pts per right call · +5 bonus every 3-win streak · No money.
        </p>
      </div>

      {/* Personal rank gap anchor */}
      {me && (
        <div
          className="rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[13.5px]"
          style={{ background: 'var(--brand-soft)', borderColor: 'var(--brand-line)', color: 'var(--brand-text)' }}
        >
          <span className="font-extrabold">
            {gapToFirst === 0
              ? myIndex === 0
                ? `You're leading the barkada (#1) with ${me.points} pts.`
                : `Tied for #1 with ${first?.displayName ?? '1st place'} at ${me.points} pts.`
              : `You're #${myIndex + 1} · ${gapToFirst} pts behind ${first?.displayName ?? '1st place'}.`}
          </span>
          <span className="inline-flex items-center gap-1 font-extrabold text-[var(--sealed-fg)] st-num">
            <Flame size={15} aria-hidden="true" />
            <span>{me.currentStreak} streak</span>
          </span>
        </div>
      )}

      {/* WagerLab-style Top-3 Podium Hero */}
      {standings.length >= 3 && first && second && third && (
        <section className="st-podium-3 pt-1" aria-label="Top 3 podium">
          {/* #2 left */}
          <div className="st-podium-col st-podium-second">
            <div className="text-[11px] font-extrabold text-[var(--muted)] uppercase tracking-[0.06em] mb-1.5">
              #2
            </div>
            <div className="flex justify-center">
              <MemberAvatar name={second.displayName} size={44} />
            </div>
            <div className="st-display text-[14.5px] font-extrabold text-[var(--ink)] mt-2 truncate">
              {second.displayName}
            </div>
            <div className="st-display st-num text-[20px] font-extrabold text-[var(--brand-text)] leading-tight mt-0.5">
              {second.points} <span className="text-[11px] text-[var(--muted)]">pts</span>
            </div>
            <div className="mt-1 inline-flex items-center gap-0.5 text-[11.5px] font-bold text-[var(--sealed-fg)] st-num">
              <Flame size={12} aria-hidden="true" />
              {second.currentStreak}
            </div>
          </div>

          {/* #1 center elevated */}
          <div className="st-podium-col st-podium-first">
            <div className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#FCD34D] uppercase tracking-[0.06em] mb-1.5">
              <Crown size={14} aria-hidden="true" />
              <span>#1 Leader</span>
            </div>
            <div className="flex justify-center">
              <MemberAvatar name={first.displayName} size={56} />
            </div>
            <div className="st-display text-[16px] font-extrabold text-[var(--ink)] mt-2 truncate">
              {first.displayName}
            </div>
            <div className="st-display st-num text-[26px] font-extrabold text-[#FCD34D] leading-tight mt-0.5">
              {first.points} <span className="text-[12px] text-[var(--muted)]">pts</span>
            </div>
            <div className="mt-1 inline-flex items-center gap-1 text-[12px] font-bold text-[#FCD34D] st-num">
              <Trophy size={13} aria-hidden="true" />
              <span>{first.accuracyPct}% acc</span>
            </div>
          </div>

          {/* #3 right */}
          <div className="st-podium-col st-podium-third">
            <div className="text-[11px] font-extrabold text-[var(--muted)] uppercase tracking-[0.06em] mb-1.5">
              #3
            </div>
            <div className="flex justify-center">
              <MemberAvatar name={third.displayName} size={42} />
            </div>
            <div className="st-display text-[14px] font-extrabold text-[var(--ink)] mt-2 truncate">
              {third.displayName}
            </div>
            <div className="st-display st-num text-[19px] font-extrabold text-[var(--brand-text)] leading-tight mt-0.5">
              {third.points} <span className="text-[11px] text-[var(--muted)]">pts</span>
            </div>
            <div className="mt-1 inline-flex items-center gap-0.5 text-[11.5px] font-bold text-[var(--sealed-fg)] st-num">
              <Flame size={12} aria-hidden="true" />
              {third.currentStreak}
            </div>
          </div>
        </section>
      )}

      {/* Full standings with accuracy bars */}
      <section className="st-card p-3.5 sm:p-5 space-y-2.5" aria-label="Full rankings">
        {standings.map((row, idx) => {
          const isMe = row.memberId === currentMemberId;
          return (
            <div
              key={row.memberId}
              className="rounded-xl border p-3 sm:p-3.5 space-y-2"
              style={
                isMe
                  ? { background: 'var(--brand-soft)', borderColor: 'var(--brand-line)' }
                  : { background: 'var(--surface-soft)', borderColor: 'var(--line)' }
              }
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="st-display st-num w-6 text-[14px] font-extrabold text-[var(--muted)] shrink-0">
                    #{idx + 1}
                  </span>
                  <MemberAvatar name={row.displayName} size={36} />
                  <div className="min-w-0">
                    <div className="text-[15px] font-extrabold text-[var(--ink)] truncate">
                      {row.displayName} {isMe ? '(You)' : ''}
                    </div>
                    <div className="text-[12px] text-[var(--muted)] st-num">
                      {row.correctCount}/{row.resolvedPicksCount} right · Best streak {row.bestStreak}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="st-display st-num text-[21px] font-extrabold text-[var(--brand-text)] leading-none">
                    {row.points} <span className="text-[11.5px] font-bold text-[var(--muted)]">pts</span>
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-bold text-[var(--sealed-fg)] st-num">
                    <Flame size={12} aria-hidden="true" />
                    <span>{row.currentStreak}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="st-split-track flex-1">
                  <div className="st-split-fill" style={{ width: `${row.accuracyPct}%` }} />
                </div>
                <span className="text-[11.5px] font-bold text-[var(--muted)] st-num w-10 text-right">
                  {row.accuracyPct}%
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {shareSlot}
    </div>
  );
}
