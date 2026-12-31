'use client';

import { Flame, Trophy } from 'lucide-react';
import type { LeaderboardEntry } from '@/lib/types';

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
  return (
    <div className="space-y-4 st-rise max-w-[780px]">
      <div>
        <h1 className="m-0 text-[22px] sm:text-[28px] font-extrabold tracking-[-0.025em] text-[var(--ink)]">
          Barkada scores
        </h1>
        <p className="m-0 mt-0.5 text-[13px] sm:text-[14px] text-[var(--muted)]">
          {leagueName} · +10 pts per right call · +5 bonus every 3-win streak · No money.
        </p>
      </div>

      <section className="st-card p-3.5 sm:p-5 space-y-2.5" aria-label="Leaderboard rankings">
        {standings.map((row, idx) => {
          const isMe = row.memberId === currentMemberId;
          return (
            <div
              key={row.memberId}
              className="rounded-xl border p-3 sm:p-3.5 flex items-center justify-between gap-3"
              style={
                isMe
                  ? { background: 'var(--brand-soft)', borderColor: 'var(--brand-line)' }
                  : { background: 'var(--surface-soft)', borderColor: 'var(--line)' }
              }
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="st-display st-num h-9 w-9 rounded-full flex items-center justify-center text-[15px] font-extrabold shrink-0"
                  style={
                    idx === 0
                      ? { background: 'var(--sealed-bg)', color: 'var(--sealed-fg)' }
                      : { background: '#FFFFFF', color: 'var(--ink-2)', border: '1px solid var(--line)' }
                  }
                >
                  {idx === 0 ? <Trophy size={17} aria-hidden="true" /> : idx + 1}
                </div>
                <div className="min-w-0">
                  <div className="text-[15px] font-extrabold text-[var(--ink)] truncate">
                    {row.displayName} {isMe ? '(You)' : ''}
                  </div>
                  <div className="text-[12px] text-[var(--muted)] st-num">
                    {row.correctCount}/{row.resolvedPicksCount} right · {row.accuracyPct}% · Best streak {row.bestStreak}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="st-display st-num text-[22px] font-extrabold text-[var(--brand)] leading-none">
                  {row.points} <span className="text-[12px] font-bold text-[var(--muted)]">pts</span>
                </div>
                <div className="mt-1 inline-flex items-center gap-1 text-[12px] font-bold text-[var(--sealed-fg)] st-num">
                  <Flame size={13} aria-hidden="true" />
                  <span>{row.currentStreak}</span>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {shareSlot}
    </div>
  );
}
