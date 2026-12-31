'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  Lock,
  PlusCircle,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { formatDeadlineShort } from '@/lib/scoring';
import {
  STATUS_LABELS,
  type LeaderboardEntry,
  type PredictionPublicView,
} from '@/lib/types';

interface FeedClientProps {
  initialPredictions: PredictionPublicView[];
  standings: LeaderboardEntry[];
  currentMemberId: string;
  currentMemberName: string;
}

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'voting', label: 'Voting' },
  { id: 'resolved', label: 'Resolved' },
] as const;

export function FeedClient({
  initialPredictions,
  standings,
  currentMemberId,
  currentMemberName,
}: FeedClientProps) {
  const router = useRouter();
  const [predictions, setPredictions] = useState<PredictionPublicView[]>(initialPredictions);
  const [filter, setFilter] = useState<(typeof FILTER_TABS)[number]['id']>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Keep local state in sync when server props update after member switch
  const [prevInitial, setPrevInitial] = useState(initialPredictions);
  if (prevInitial !== initialPredictions) {
    setPrevInitial(initialPredictions);
    setPredictions(initialPredictions);
  }

  const myStats = standings.find((s) => s.memberId === currentMemberId);
  const openCount = predictions.filter((p) => p.status === 'open').length;

  const filtered = useMemo(() => {
    return predictions.filter((p) => {
      if (filter === 'all') return true;
      if (filter === 'open') return p.status === 'open';
      if (filter === 'voting') {
        return p.status === 'locked' || p.status === 'pending_confirm' || p.status === 'disputed';
      }
      return p.status === 'resolved';
    });
  }, [predictions, filter]);

  async function quickPick(predId: string, optionIndex: number) {
    setBusyId(predId);
    setToast(null);
    try {
      const res = await fetch(`/api/predictions/${encodeURIComponent(predId)}/pick`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionIndex }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error ?? 'Could not save pick.');
      } else {
        setPredictions((prev) =>
          prev.map((p) => (p.id === predId ? (data.prediction as PredictionPublicView) : p))
        );
        setToast('Pick sealed! Hidden from everyone else until lock.');
      }
    } finally {
      setBusyId(null);
    }
  }

  async function subjectAction(predId: string, action: 'decline' | 'delete') {
    setBusyId(predId);
    setToast(null);
    try {
      const res = await fetch(`/api/predictions/${encodeURIComponent(predId)}/subject-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error ?? 'Action failed.');
      } else {
        setPredictions((prev) => prev.filter((p) => p.id !== predId));
        setToast(action === 'decline' ? 'Prediction declined and picks cleared.' : 'Prediction deleted.');
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-3 sm:space-y-5 st-rise">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="m-0 text-[22px] sm:text-[30px] font-extrabold tracking-[-0.025em] leading-tight text-[var(--ink)]">
            Hey, {currentMemberName}
          </h1>
          <p className="m-0 mt-0.5 text-[12.5px] sm:text-[14px] text-[var(--muted)]">
            Sealed barkada calls — picks reveal together at lock.
          </p>
        </div>
        <Link href="/new" className="st-btn st-btn-brand st-desktop-only">
          <PlusCircle size={17} aria-hidden="true" />
          <span>New prediction</span>
        </Link>
      </div>

      {/* Compact 1-row stat strip on phone & desktop */}
      <section className="st-stats-3" aria-label="Your standing">
        <div className="st-card px-2.5 py-2 sm:p-4 text-center sm:text-left">
          <div className="text-[11px] sm:text-[12.5px] text-[var(--muted)]">My points</div>
          <div className="st-display st-num text-[22px] sm:text-[30px] font-extrabold text-[var(--brand)] leading-tight mt-0.5">
            {myStats?.points ?? 0}
          </div>
        </div>
        <div className="st-card px-2.5 py-2 sm:p-4 text-center sm:text-left">
          <div className="text-[11px] sm:text-[12.5px] text-[var(--muted)]">Streak</div>
          <div className="st-display st-num text-[22px] sm:text-[30px] font-extrabold text-[var(--sealed-fg)] leading-tight mt-0.5 inline-flex items-center justify-center sm:justify-start gap-1">
            <Flame size={17} aria-hidden="true" />
            <span>{myStats?.currentStreak ?? 0}</span>
          </div>
        </div>
        <div className="st-card px-2.5 py-2 sm:p-4 text-center sm:text-left">
          <div className="text-[11px] sm:text-[12.5px] text-[var(--muted)]">Open calls</div>
          <div className="st-display st-num text-[22px] sm:text-[30px] font-extrabold text-[var(--ink)] leading-tight mt-0.5">
            {openCount}
          </div>
        </div>
      </section>

      {/* Filter pills — 4 single-row slots even at 360px */}
      <div className="st-tabs-4" role="group" aria-label="Filter predictions">
        {FILTER_TABS.map((t) => {
          const active = filter === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(t.id)}
              className="min-h-[40px] px-1 rounded-full border text-[12px] sm:text-[13px] font-bold cursor-pointer transition-colors"
              style={
                active
                  ? { background: 'var(--ink)', color: '#FFFFFF', borderColor: 'var(--ink)' }
                  : { background: '#FFFFFF', color: 'var(--ink-2)', borderColor: 'var(--line)' }
              }
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {toast && (
        <div role="status" className="rounded-xl border border-[#A6DDBD] bg-[var(--win-bg)] px-3.5 py-2 text-[13px] font-bold text-[var(--win-fg)] flex items-center gap-2">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Prediction cards */}
      <section className="space-y-3" aria-label="Predictions feed">
        {filtered.length === 0 ? (
          <div className="st-card-soft p-6 text-center">
            <p className="m-0 text-[14.5px] font-bold text-[var(--ink)]">
              Walang prediction sa tab na ito yet.
            </p>
            <Link href="/new" className="st-btn st-btn-brand mt-3">
              <PlusCircle size={16} aria-hidden="true" />
              <span>Create a call</span>
            </Link>
          </div>
        ) : (
          filtered.map((pred) => {
            const isSubject = pred.subjectMemberId === currentMemberId;
            return (
              <article key={pred.id} className="st-card p-3.5 sm:p-5 space-y-2.5 sm:space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`st-badge st-badge-${pred.status}`}>
                      {pred.status === 'open' && <Lock size={12} aria-hidden="true" />}
                      {STATUS_LABELS[pred.status]}
                    </span>
                    {pred.subjectName && (
                      <span className="st-badge st-badge-neutral">About: {pred.subjectName}</span>
                    )}
                    {pred.aiAssisted && (
                      <span className="st-badge st-badge-neutral">AI draft</span>
                    )}
                  </div>
                  <span className="st-num text-[12px] text-[var(--muted)]">
                    Locks {formatDeadlineShort(pred.lockAt)}
                  </span>
                </div>

                <h2 className="m-0 text-[16.5px] sm:text-[18.5px] font-extrabold leading-snug text-[var(--ink)]">
                  <Link href={`/predictions/${pred.id}`} className="no-underline hover:underline">
                    {pred.question}
                  </Link>
                </h2>

                {/* Subject consent banner */}
                {isSubject && (
                  <div className="rounded-xl border border-[#F3B8B2] bg-[var(--dispute-bg)] p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--dispute-fg)]">
                      <ShieldAlert size={16} aria-hidden="true" />
                      This prediction is about you — decline or delete anytime.
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === pred.id}
                        onClick={() => subjectAction(pred.id, 'decline')}
                        className="st-btn st-btn-secondary min-h-[36px] px-3 text-[12.5px]"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        disabled={busyId === pred.id}
                        onClick={() => subjectAction(pred.id, 'delete')}
                        className="st-btn st-btn-danger min-h-[36px] px-3 text-[12.5px]"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Open: 1-tap sealed option picker */}
                {pred.status === 'open' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {pred.options.map((opt, idx) => {
                      const picked = pred.myPickOptionIndex === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={busyId === pred.id}
                          aria-pressed={picked}
                          onClick={() => quickPick(pred.id, idx)}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl border text-left text-[13.5px] font-bold cursor-pointer flex items-center justify-between gap-2 transition-colors"
                          style={
                            picked
                              ? { background: 'var(--brand)', color: '#FFFFFF', borderColor: 'var(--brand)' }
                              : { background: 'var(--surface-soft)', color: 'var(--ink)', borderColor: 'var(--line)' }
                          }
                        >
                          <span className="truncate">{opt}</span>
                          {picked && <span className="text-[11px] shrink-0">Sealed</span>}
                        </button>
                      );
                    })}
                  </div>
                ) : pred.status === 'resolved' && pred.resolvedOptionIndex !== null ? (
                  <div className="rounded-xl bg-[var(--win-bg)] border border-[#A6DDBD] px-3 py-2 text-[13px] font-bold text-[var(--win-fg)]">
                    Outcome: {pred.options[pred.resolvedOptionIndex]}
                  </div>
                ) : pred.proposedOptionIndex !== null ? (
                  <div className="rounded-xl bg-[var(--brand-soft)] border border-[var(--brand-line)] px-3 py-2 text-[13px] font-bold text-[var(--brand)]">
                    Proposed: {pred.options[pred.proposedOptionIndex]} · {pred.confirmCount} confirm · {pred.disputeCount} dispute
                  </div>
                ) : null}

                <div className="pt-2 border-t border-[var(--line-soft)] flex items-center justify-between gap-2 text-[12px] text-[var(--muted)]">
                  <span className="st-num">
                    {pred.pickCount} of {pred.totalMembers} picked
                    {pred.status === 'open' ? ' · hidden until lock' : ''}
                  </span>
                  <Link
                    href={`/predictions/${pred.id}`}
                    className="inline-flex items-center gap-1 font-bold text-[var(--brand)] no-underline hover:underline whitespace-nowrap min-h-[30px]"
                  >
                    <span>
                      {pred.status === 'resolved'
                        ? 'Share card'
                        : pred.status === 'pending_confirm' || pred.status === 'locked'
                          ? 'Vote / view'
                          : 'Details'}
                    </span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
