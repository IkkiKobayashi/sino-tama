'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronUp,
  Crown,
  Flame,
  Lock,
  Plus,
  PlusCircle,
  Scale,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { computeOptionSplit } from '@/lib/scoring';
import {
  REACTION_KEYS,
  REACTION_LABELS,
  type LeaderboardEntry,
  type LeagueMember,
  type PredictionPublicView,
  type ReactionKey,
} from '@/lib/types';
import { AvatarStack, MemberAvatar } from './AvatarChip';
import { CountdownBadge } from './CountdownBadge';

interface FeedClientProps {
  initialPredictions: PredictionPublicView[];
  standings: LeaderboardEntry[];
  members: LeagueMember[];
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
  members,
  currentMemberId,
  currentMemberName,
}: FeedClientProps) {
  const router = useRouter();
  const [predictions, setPredictions] = useState<PredictionPublicView[]>(initialPredictions);
  const [filter, setFilter] = useState<(typeof FILTER_TABS)[number]['id']>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [slipOpen, setSlipOpen] = useState(false);

  const [prevInitial, setPrevInitial] = useState(initialPredictions);
  if (prevInitial !== initialPredictions) {
    setPrevInitial(initialPredictions);
    setPredictions(initialPredictions);
  }

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const myStats = standings.find((s) => s.memberId === currentMemberId);
  const mySealedCalls = predictions.filter((p) => p.status === 'open' && p.myPickOptionIndex !== null);

  // Soonest-locking open prediction becomes the WagerLab Spotlight Hero
  const spotlightId = useMemo(() => {
    if (filter !== 'all' && filter !== 'open') return null;
    const opens = predictions
      .filter((p) => p.status === 'open')
      .sort((a, b) => new Date(a.lockAt).getTime() - new Date(b.lockAt).getTime());
    return opens[0]?.id ?? null;
  }, [predictions, filter]);

  const filtered = useMemo(() => {
    const base = predictions.filter((p) => {
      if (filter === 'all') return true;
      if (filter === 'open') return p.status === 'open';
      if (filter === 'voting') {
        return p.status === 'locked' || p.status === 'pending_confirm' || p.status === 'disputed';
      }
      return p.status === 'resolved';
    });
    // Put spotlight card first when present
    if (!spotlightId) return base;
    const hero = base.find((p) => p.id === spotlightId);
    if (!hero) return base;
    return [hero, ...base.filter((p) => p.id !== spotlightId)];
  }, [predictions, filter, spotlightId]);

  const activityItems = useMemo(() => {
    const items: Array<{ id: string; actor: string; text: string; predId: string }> = [];
    for (const p of predictions) {
      if (p.status === 'resolved' && p.resolvedOptionIndex !== null) {
        items.push({
          id: `res-${p.id}`,
          actor: p.proposedByName ?? p.createdByName,
          text: `resolved "${p.options[p.resolvedOptionIndex]}"`,
          predId: p.id,
        });
      } else if (p.votes.length > 0) {
        const latestVote = p.votes[p.votes.length - 1];
        items.push({
          id: `vote-${p.id}`,
          actor: latestVote.displayName,
          text: `voted ${latestVote.vote} on verdict`,
          predId: p.id,
        });
      } else if (p.pickCount > 0) {
        const lastPickerId = p.pickedMemberIds[p.pickedMemberIds.length - 1];
        const lastName = memberById.get(lastPickerId)?.displayName ?? 'Member';
        items.push({
          id: `pick-${p.id}`,
          actor: lastName,
          text: 'sealed a pick',
          predId: p.id,
        });
      }
    }
    return items.slice(0, 4);
  }, [predictions, memberById]);

  async function quickPick(predId: string, optionIndex: number) {
    const snapshot = predictions;
    setBusyId(predId);
    setToast(null);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(10);
    }
    setPredictions((prev) =>
      prev.map((p) => {
        if (p.id !== predId) return p;
        const alreadyPicked = p.pickedMemberIds.includes(currentMemberId);
        return {
          ...p,
          myPickOptionIndex: optionIndex,
          pickedMemberIds: alreadyPicked ? p.pickedMemberIds : [...p.pickedMemberIds, currentMemberId],
          pickCount: alreadyPicked ? p.pickCount : p.pickCount + 1,
        };
      })
    );
    try {
      const res = await fetch(`/api/predictions/${encodeURIComponent(predId)}/pick`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionIndex }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPredictions(snapshot);
        setToast(data.error ?? 'Could not save pick.');
      } else {
        setPredictions((prev) =>
          prev.map((p) => (p.id === predId ? (data.prediction as PredictionPublicView) : p))
        );
        setToast('Pick sealed! Hidden from everyone else until lock.');
      }
    } catch {
      setPredictions(snapshot);
      setToast('Network error — pick reverted.');
    } finally {
      setBusyId(null);
    }
  }

  async function quickVote(predId: string, vote: 'confirm' | 'dispute') {
    setBusyId(predId);
    setToast(null);
    try {
      const res = await fetch(`/api/predictions/${encodeURIComponent(predId)}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vote }),
      });
      const data = await res.json();
      if (!res.ok) setToast(data.error ?? 'Could not save vote.');
      else {
        const updated = data.prediction as PredictionPublicView;
        setPredictions((prev) => prev.map((p) => (p.id === predId ? updated : p)));
        setToast(
          updated.status === 'resolved'
            ? 'Confirmed! Points and streaks updated.'
            : updated.status === 'disputed'
              ? 'Marked disputed — 0 pts until agreed.'
              : 'Vote recorded.'
        );
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleReaction(predId: string, reaction: ReactionKey) {
    const snapshot = predictions;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(8);
    }
    setPredictions((prev) =>
      prev.map((p) => {
        if (p.id !== predId) return p;
        const has = p.myReactions.includes(reaction);
        const nextMy = has
          ? p.myReactions.filter((k) => k !== reaction)
          : [...p.myReactions, reaction];
        const nextCount = Math.max(0, (p.reactionCounts[reaction] ?? 0) + (has ? -1 : 1));
        return {
          ...p,
          myReactions: nextMy,
          reactionCounts: { ...p.reactionCounts, [reaction]: nextCount },
        };
      })
    );
    try {
      const res = await fetch(`/api/predictions/${encodeURIComponent(predId)}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reaction }),
      });
      const data = await res.json();
      if (res.ok && data.prediction) {
        setPredictions((prev) =>
          prev.map((p) => (p.id === predId ? (data.prediction as PredictionPublicView) : p))
        );
      } else {
        setPredictions(snapshot);
        if (res.status === 429) {
          setToast(data.error ?? 'Too many reactions right now — wait a moment.');
        }
      }
    } catch {
      setPredictions(snapshot);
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
      if (!res.ok) setToast(data.error ?? 'Action failed.');
      else {
        setPredictions((prev) => prev.filter((p) => p.id !== predId));
        setToast(action === 'decline' ? 'Prediction declined and picks cleared.' : 'Prediction deleted.');
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  function renderReactions(pred: PredictionPublicView) {
    return (
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick reactions">
        {REACTION_KEYS.map((key) => {
          const active = pred.myReactions.includes(key);
          const count = pred.reactionCounts[key] ?? 0;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => handleReaction(pred.id, key)}
              className="st-react-chip"
            >
              <span>{REACTION_LABELS[key]}</span>
              {count > 0 && <span className="st-num opacity-80">{count}</span>}
            </button>
          );
        })}
      </div>
    );
  }

  function renderCard(pred: PredictionPublicView) {
    const isSpotlight = pred.id === spotlightId;
    const isSubject = pred.subjectMemberId === currentMemberId;
    const pickerNames = pred.pickedMemberIds
      .map((id) => memberById.get(id)?.displayName)
      .filter((n): n is string => Boolean(n));
    const waitingCount = Math.max(0, pred.totalMembers - pred.pickCount);

    const subjectBanner = isSubject ? (
      <div className="rounded-xl border border-[var(--dispute-line)] bg-[var(--dispute-bg)] p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12px] sm:text-[12.5px] font-bold text-[var(--dispute-fg)]">
          <ShieldAlert size={15} className="shrink-0" aria-hidden="true" />
          This call is about you — decline or delete anytime.
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={busyId === pred.id}
            onClick={() => subjectAction(pred.id, 'decline')}
            className="st-btn st-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 text-[12px]"
          >
            Decline
          </button>
          <button
            type="button"
            disabled={busyId === pred.id}
            onClick={() => subjectAction(pred.id, 'delete')}
            className="st-btn st-btn-danger min-h-[44px] sm:min-h-[34px] px-3 text-[12px]"
          >
            <Trash2 size={13} aria-hidden="true" />
            <span>Delete</span>
          </button>
        </div>
      </div>
    ) : null;

    // Archetype 1: Closing-Next SPOTLIGHT Slip (WagerLab featured matchup)
    if (isSpotlight && pred.status === 'open') {
      return (
        <article key={pred.id} className="st-spotlight">
          <div className="st-spotlight-head flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F6C445] text-[#1C1404] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.05em] whitespace-nowrap">
                Closing next
              </span>
              {pred.subjectName && (
                <span className="text-[12px] font-bold text-[#A7F3D0] truncate">
                  About {pred.subjectName}
                </span>
              )}
            </div>
            <CountdownBadge lockAt={pred.lockAt} tone="dark" />
          </div>

          <div className="p-3.5 sm:p-5 space-y-3">
            <h2 className="m-0 text-[18px] sm:text-[21px] font-extrabold leading-snug text-[var(--ink)]">
              <Link href={`/predictions/${pred.id}`} className="no-underline hover:underline">
                {pred.question}
              </Link>
            </h2>

            {subjectBanner}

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
                    className="min-h-[48px] px-3.5 py-2.5 rounded-xl border-2 text-left text-[13.5px] font-bold cursor-pointer flex items-center justify-between gap-2 transition-colors"
                    style={
                      picked
                        ? { background: 'var(--brand)', color: 'var(--brand-ink)', borderColor: 'var(--brand)' }
                        : { background: 'var(--surface-soft)', color: 'var(--ink)', borderColor: 'var(--line)' }
                    }
                  >
                    <span className="truncate">{opt}</span>
                    {picked && <span className="st-seal-stamp shrink-0">Sealed</span>}
                  </button>
                );
              })}
            </div>

            <hr className="st-ticket-divider" />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <AvatarStack names={pickerNames} waitingCount={waitingCount} size={26} showLock />
              <Link
                href={`/predictions/${pred.id}`}
                className="inline-flex items-center gap-1 text-[12.5px] font-extrabold text-[var(--brand-text)] no-underline hover:underline whitespace-nowrap"
              >
                <span>Open slip</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {renderReactions(pred)}
          </div>
        </article>
      );
    }

    // Archetype 2: Verdict Court (Locked / Pending Confirm / Disputed) w/ Tug-of-War Bar
    if (pred.status === 'locked' || pred.status === 'pending_confirm' || pred.status === 'disputed') {
      const totalVotes = pred.confirmCount + pred.disputeCount;
      const confirmPct = totalVotes > 0 ? Math.round((pred.confirmCount / totalVotes) * 100) : 50;
      const disputePct = totalVotes > 0 ? 100 - confirmPct : 50;

      return (
        <article key={pred.id} className="st-court-card">
          <div className="px-4 py-2.5 bg-[var(--brand-soft)] border-b border-[var(--brand-line)] flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[var(--brand-text)] uppercase tracking-[0.05em]">
              <Scale size={14} aria-hidden="true" />
              <span>{pred.status === 'disputed' ? 'Disputed verdict' : 'Verdict court'}</span>
            </span>
            <span className="text-[11.5px] font-bold text-[var(--brand-text)]">
              Revealed · {pred.pickCount} picks
            </span>
          </div>

          <div className="p-3.5 sm:p-5 space-y-3">
            <h2 className="m-0 text-[16.5px] sm:text-[18px] font-extrabold leading-snug text-[var(--ink)]">
              <Link href={`/predictions/${pred.id}`} className="no-underline hover:underline">
                {pred.question}
              </Link>
            </h2>

            {pred.proposedOptionIndex !== null && (
              <div className="space-y-2 rounded-xl bg-[var(--surface-soft)] border border-[var(--line)] p-3">
                <div className="text-[12.5px] text-[var(--ink-2)]">
                  Proposed by <strong>{pred.proposedByName}</strong>:{' '}
                  <strong className="text-[var(--brand-text)]">{pred.options[pred.proposedOptionIndex]}</strong>
                </div>

                <div className="st-tug-track" role="img" aria-label={`${pred.confirmCount} confirm, ${pred.disputeCount} dispute`}>
                  <div className="st-tug-confirm" style={{ width: `${confirmPct}%` }} />
                  <div className="st-tug-dispute" style={{ width: `${disputePct}%` }} />
                </div>

                <div className="flex items-center justify-between text-[11.5px] font-bold st-num">
                  <span className="text-[var(--win-fg)]">{pred.confirmCount} confirm</span>
                  <span className="text-[var(--dispute-fg)]">{pred.disputeCount} dispute</span>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={busyId === pred.id}
                    onClick={() => quickVote(pred.id, 'confirm')}
                    className="st-btn st-btn-win min-h-[44px] sm:min-h-[38px] px-3 text-[12.5px]"
                  >
                    <ThumbsUp size={14} aria-hidden="true" />
                    <span>Confirm</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === pred.id}
                    onClick={() => quickVote(pred.id, 'dispute')}
                    className="st-btn st-btn-danger min-h-[44px] sm:min-h-[38px] px-3 text-[12.5px]"
                  >
                    <ThumbsDown size={14} aria-hidden="true" />
                    <span>Dispute</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              {renderReactions(pred)}
              <Link
                href={`/predictions/${pred.id}`}
                className="inline-flex items-center gap-1 text-[12.5px] font-extrabold text-[var(--brand-text)] no-underline hover:underline whitespace-nowrap"
              >
                <span>Flip picks</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </article>
      );
    }

    // Archetype 3: Resolved Trophy Ticket w/ Option Split Bars
    if (pred.status === 'resolved' && pred.resolvedOptionIndex !== null) {
      const splits = computeOptionSplit(pred);
      const winners = pred.revealedPicks
        .filter((p) => p.optionIndex === pred.resolvedOptionIndex)
        .map((p) => p.displayName);

      return (
        <article key={pred.id} className="st-resolved-card">
          <div className="px-4 py-2 bg-[var(--win-bg)] border-b border-[var(--win-line)] flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[var(--win-fg)] uppercase tracking-[0.05em]">
              <Trophy size={14} aria-hidden="true" />
              <span>Resolved · {pred.options[pred.resolvedOptionIndex]}</span>
            </span>
            <span className="text-[11.5px] font-bold text-[var(--win-fg)]">+10 pts</span>
          </div>

          <div className="p-3.5 sm:p-5 space-y-2.5">
            <h2 className="m-0 text-[16px] sm:text-[17.5px] font-extrabold leading-snug text-[var(--ink)]">
              <Link href={`/predictions/${pred.id}`} className="no-underline hover:underline">
                {pred.question}
              </Link>
            </h2>

            {splits.length > 0 && (
              <div className="space-y-1.5">
                {splits.map((row) => {
                  const isWin = row.index === pred.resolvedOptionIndex;
                  return (
                    <div key={row.index} className="space-y-0.5">
                      <div className="flex justify-between text-[12px] font-bold">
                        <span style={{ color: isWin ? 'var(--win-fg)' : 'var(--ink-2)' }}>{row.label}</span>
                        <span className="st-num text-[var(--muted)]">{row.pct}% ({row.count})</span>
                      </div>
                      <div className="st-split-track">
                        <div
                          className="st-split-fill"
                          style={{
                            width: `${row.pct}%`,
                            background: isWin ? 'var(--win-bar)' : '#475569',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <hr className="st-ticket-divider" />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex -space-x-2 shrink-0">
                  {winners.slice(0, 4).map((w) => (
                    <MemberAvatar key={w} name={w} size={24} />
                  ))}
                </div>
                <span className="text-[12px] font-bold text-[var(--win-fg)] truncate">
                  {winners.length > 0 ? `Called it: ${winners.join(', ')}` : 'No winners'}
                </span>
              </div>
              <Link
                href={`/predictions/${pred.id}`}
                className="inline-flex items-center gap-1 text-[12.5px] font-extrabold text-[var(--brand-text)] no-underline hover:underline whitespace-nowrap"
              >
                <span>Share card</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </article>
      );
    }

    // Archetype 4: Standard Sealed Ticket (Open non-spotlight)
    return (
      <article key={pred.id} className="st-card p-3.5 sm:p-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="st-badge st-badge-open">
              <Lock size={12} aria-hidden="true" />
              Sealed
            </span>
            {pred.subjectName && <span className="st-badge st-badge-neutral">About: {pred.subjectName}</span>}
            {pred.aiAssisted && <span className="st-badge st-badge-neutral">AI draft</span>}
          </div>
          <CountdownBadge lockAt={pred.lockAt} />
        </div>

        <h2 className="m-0 text-[16.5px] sm:text-[18px] font-extrabold leading-snug text-[var(--ink)]">
          <Link href={`/predictions/${pred.id}`} className="no-underline hover:underline">
            {pred.question}
          </Link>
        </h2>

        {subjectBanner}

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
                    ? { background: 'var(--brand)', color: 'var(--brand-ink)', borderColor: 'var(--brand)' }
                    : { background: 'var(--surface-soft)', color: 'var(--ink)', borderColor: 'var(--line)' }
                }
              >
                <span className="truncate">{opt}</span>
                {picked && <span className="st-seal-stamp shrink-0">Sealed</span>}
              </button>
            );
          })}
        </div>

        <hr className="st-ticket-divider" />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <AvatarStack names={pickerNames} waitingCount={waitingCount} size={24} showLock />
          <Link
            href={`/predictions/${pred.id}`}
            className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[var(--brand-text)] no-underline hover:underline whitespace-nowrap"
          >
            <span>Details</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        {renderReactions(pred)}
      </article>
    );
  }

  return (
    <>
    <div className="space-y-2.5 sm:space-y-4 st-rise st-feed-mobile-pad">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="m-0 text-[21px] sm:text-[30px] font-extrabold tracking-[-0.025em] leading-tight text-[var(--ink)]">
            Hey, {currentMemberName}
          </h1>
          <p className="m-0 mt-0.5 text-[12px] sm:text-[14px] text-[var(--muted)]">
            Tap a friend to call, or pick below.
          </p>
        </div>
        <div className="st-mobile-only-rail shrink-0">
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--brand-line)] bg-[var(--brand-soft)] px-2.5 py-1 text-[12px] font-extrabold text-[var(--brand-text)] st-num whitespace-nowrap">
            <span>{myStats?.points ?? 0}p</span>
            <span className="opacity-50">·</span>
            <Flame size={12} className="text-[#FCD34D]" aria-hidden="true" />
            <span className="text-[#FCD34D]">{myStats?.currentStreak ?? 0}</span>
          </span>
        </div>
        <Link href="/new" className="st-btn st-btn-brand st-desktop-only">
          <PlusCircle size={17} aria-hidden="true" />
          <span>New prediction</span>
        </Link>
      </div>

      {/* WagerLab Quick-Challenge Barkada Avatar Strip */}
      <div className="st-avatar-rail-wrap">
        <section aria-label="Quick challenge a friend" className="st-avatar-rail">
          <Link
            href="/new"
            className="shrink-0 flex flex-col items-center gap-1 w-[52px] sm:w-[58px] no-underline"
          >
            <span className="inline-flex items-center justify-center h-10 w-10 rounded-full border-2 border-dashed border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)]">
              <Plus size={18} aria-hidden="true" />
            </span>
            <span className="text-[11px] font-bold text-[var(--brand-text)] truncate max-w-full">New call</span>
          </Link>
          {members.map((m) => {
            const entry = standings.find((s) => s.memberId === m.id);
            return (
              <Link
                key={m.id}
                href={`/new?about=${encodeURIComponent(m.id)}`}
                className="shrink-0 flex flex-col items-center gap-1 w-[52px] sm:w-[58px] no-underline"
                title={`Make a call about ${m.displayName}`}
              >
                <MemberAvatar name={m.displayName} size={40} />
                <span className="text-[11px] font-bold text-[var(--ink-2)] truncate max-w-full">
                  {m.displayName}
                </span>
                <span className="text-[10px] font-bold text-[var(--muted)] st-num -mt-1">
                  {entry?.points ?? 0}p
                </span>
              </Link>
            );
          })}
        </section>
      </div>

      {/* Filter pills — proportional single row even at 360px */}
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
                  ? { background: 'var(--brand)', color: 'var(--brand-ink)', borderColor: 'var(--brand)' }
                  : { background: 'var(--surface)', color: 'var(--ink-2)', borderColor: 'var(--line)' }
              }
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {toast && (
        <div role="status" className="rounded-xl border border-[var(--win-line)] bg-[var(--win-bg)] px-3.5 py-2 text-[13px] font-bold text-[var(--win-fg)] flex items-center gap-2">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Desktop 2-column WagerLab layout: Feed + Sticky Pick Slip / Mini Podium */}
      <div className="st-feed-grid">
        <section className="space-y-3.5" aria-label="Predictions feed">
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
            filtered.map((pred) => renderCard(pred))
          )}
        </section>

        {/* WagerLab Right Rail: Pick Slip + Mini Podium + Recent Activity */}
        <aside className="st-rail-sticky space-y-3.5" aria-label="Your pick slip and standings">
          {/* Active Pick Slip (Desktop rail; mobile uses floating drawer pill) */}
          <div className="st-desktop-rail-only">
            <div className="st-card overflow-hidden">
              <div className="bg-[#121923] border-b border-[var(--line)] text-[var(--ink)] px-4 py-2.5 flex items-center justify-between gap-2">
                <span className="st-display text-[14.5px] font-extrabold">My pick slip</span>
                <span className="st-num text-[12px] font-bold text-[#FCD34D]">
                  {myStats?.points ?? 0} pts · <Flame size={12} className="inline" aria-hidden="true" /> {myStats?.currentStreak ?? 0}
                </span>
              </div>
              <div className="p-3.5 space-y-2">
                {mySealedCalls.length === 0 ? (
                  <p className="m-0 text-[12.5px] text-[var(--muted)]">
                    No open sealed picks yet — tap an option on any open call.
                  </p>
                ) : (
                  mySealedCalls.map((call) => (
                    <Link
                      key={call.id}
                      href={`/predictions/${call.id}`}
                      className="block rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2 no-underline hover:border-[var(--brand)]"
                    >
                      <div className="text-[12px] font-bold text-[var(--ink)] truncate">
                        {call.question}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11.5px]">
                        <span className="font-extrabold text-[var(--brand-text)] truncate">
                          {call.myPickOptionIndex !== null ? call.options[call.myPickOptionIndex] : ''}
                        </span>
                        <span className="st-seal-stamp">Sealed</span>
                      </div>
                    </Link>
                  ))
                )}
                <div className="pt-1.5 border-t border-dashed border-[var(--line)] text-[11px] text-[var(--muted)] text-center">
                  Points only · No money · Zero real stakes
                </div>
              </div>
            </div>
          </div>

          {/* Mini Top-3 Podium */}
          <div className="st-card p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="m-0 text-[14.5px] font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                <Crown size={15} className="text-[#F6C445]" aria-hidden="true" />
                <span>Top barkada</span>
              </h3>
              <Link href="/leaderboard" className="text-[12px] font-bold text-[var(--brand-text)] no-underline hover:underline">
                Full podium
              </Link>
            </div>
            <div className="space-y-1.5">
              {standings.slice(0, 3).map((s, idx) => (
                <div
                  key={s.memberId}
                  className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px]"
                  style={{
                    background: idx === 0 ? 'var(--sealed-bg)' : 'var(--surface-soft)',
                    border: idx === 0 ? '1px solid var(--sealed-line)' : '1px solid transparent',
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="st-display font-extrabold text-[var(--muted)] w-4">#{idx + 1}</span>
                    <MemberAvatar name={s.displayName} size={24} />
                    <span className="font-bold truncate">{s.displayName}</span>
                  </div>
                  <span className="st-display st-num font-extrabold text-[var(--brand-text)] shrink-0">
                    {s.points}p
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Live Barkada Activity */}
          {activityItems.length > 0 && (
            <div className="st-card p-3.5 space-y-2">
              <h3 className="m-0 text-[14.5px] font-extrabold text-[var(--ink)]">Recent activity</h3>
              <ul className="m-0 p-0 list-none space-y-2">
                {activityItems.map((act) => (
                  <li key={act.id} className="flex items-center gap-2 text-[12px] text-[var(--ink-2)]">
                    <MemberAvatar name={act.actor} size={22} />
                    <Link href={`/predictions/${act.predId}`} className="no-underline hover:underline min-w-0 truncate">
                      <strong>{act.actor}</strong> {act.text}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>

      {/* Mobile Floating Pick Slip Pill (rendered outside .st-rise so position:fixed anchors to viewport) */}
      <button
        type="button"
        onClick={() => setSlipOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={slipOpen}
        className="st-slip-fab"
      >
        <span className="inline-flex items-center gap-2 text-[13px] font-extrabold min-w-0 truncate">
          <Lock size={15} className="text-[var(--brand-text)] shrink-0" aria-hidden="true" />
          <span className="truncate">
            My pick slip · {mySealedCalls.length} sealed
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#FCD34D] st-num shrink-0">
          <span>{myStats?.points ?? 0} pts</span>
          <span className="opacity-50">·</span>
          <span className="inline-flex items-center gap-0.5">
            <Flame size={12} aria-hidden="true" />
            {myStats?.currentStreak ?? 0}
          </span>
          <ChevronUp size={16} className="text-[var(--brand-text)]" aria-hidden="true" />
        </span>
      </button>

      {/* Slide-Up Mobile Pick Slip Drawer */}
      {slipOpen && (
        <div
          className="st-sheet-backdrop"
          onClick={() => setSlipOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="My pick slip"
        >
          <div className="st-sheet-panel space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto h-1 w-10 rounded-full bg-[var(--line)]" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="m-0 text-[18px] font-extrabold text-[var(--ink)]">My pick slip</h2>
                <p className="m-0 text-[12px] font-bold text-[#FCD34D] st-num">
                  {myStats?.points ?? 0} pts · {myStats?.currentStreak ?? 0} streak · {mySealedCalls.length} sealed
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSlipOpen(false)}
                aria-label="Close pick slip"
                className="st-btn st-btn-secondary px-3 min-h-[44px]"
              >
                <X size={16} aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            {mySealedCalls.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-soft)] p-4 text-center space-y-2.5">
                <p className="m-0 text-[13px] text-[var(--muted)]">
                  No open sealed picks yet — tap an option on any open call.
                </p>
                <Link href="/new" onClick={() => setSlipOpen(false)} className="st-btn st-btn-brand">
                  <PlusCircle size={16} aria-hidden="true" />
                  <span>Create new call</span>
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {mySealedCalls.map((call) => (
                  <Link
                    key={call.id}
                    href={`/predictions/${call.id}`}
                    onClick={() => setSlipOpen(false)}
                    className="block rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] px-3.5 py-3 no-underline hover:border-[var(--brand)]"
                  >
                    <div className="text-[13.5px] font-extrabold text-[var(--ink)]">
                      {call.question}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[12.5px]">
                      <span className="font-extrabold text-[var(--brand-text)] truncate">
                        {call.myPickOptionIndex !== null ? call.options[call.myPickOptionIndex] : ''}
                      </span>
                      <span className="st-seal-stamp shrink-0">Sealed</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-dashed border-[var(--line)] text-[11.5px] text-[var(--muted)] text-center">
              Points only · No money · Zero real stakes
            </div>
          </div>
        </div>
      )}
    </>
  );
}
