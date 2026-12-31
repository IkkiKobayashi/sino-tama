import {
  REACTION_KEYS,
  type LeaderboardEntry,
  type LeagueMember,
  type Prediction,
  type PredictionPublicView,
  type ReactionKey,
} from './types';

const AVATAR_PALETTES = [
  { bg: '#047857', fg: '#FFFFFF' }, // emerald turf
  { bg: '#0369A1', fg: '#FFFFFF' }, // arena blue
  { bg: '#B45309', fg: '#FFFFFF' }, // sealed amber
  { bg: '#BE123C', fg: '#FFFFFF' }, // crimson berry
  { bg: '#4338CA', fg: '#FFFFFF' }, // night indigo
  { bg: '#0F766E', fg: '#FFFFFF' }, // deep teal
] as const;

export function getMemberAvatarColor(displayName: string): { bg: string; fg: string } {
  let hash = 0;
  for (let i = 0; i < displayName.length; i++) {
    hash = (hash * 31 + displayName.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

export function getInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function formatCountdownParts(
  lockAtIso: string,
  nowMs: number = Date.now()
): { locked: boolean; label: string; urgent: boolean } {
  const lockTs = new Date(lockAtIso).getTime();
  if (Number.isNaN(lockTs)) {
    return { locked: false, label: 'Open', urgent: false };
  }
  const diffMs = lockTs - nowMs;
  if (diffMs <= 0) {
    return { locked: true, label: 'Locked', urgent: false };
  }
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  if (days >= 1) {
    return { locked: false, label: `${days}d ${hrs}h ${pad(mins)}m`, urgent: false };
  }
  if (hrs >= 1) {
    return { locked: false, label: `${hrs}h ${pad(mins)}m ${pad(secs)}s`, urgent: false };
  }
  return { locked: false, label: `${pad(mins)}m ${pad(secs)}s`, urgent: true };
}

/**
 * Returns per-option pick split percentages ONLY after lock.
 * Always returns [] before lock so sealed choices can never leak.
 */
export function computeOptionSplit(
  pred: Pick<PredictionPublicView, 'isLocked' | 'options' | 'revealedPicks'>
): Array<{ index: number; label: string; count: number; pct: number }> {
  if (!pred.isLocked || pred.revealedPicks.length === 0) {
    return [];
  }
  const total = pred.revealedPicks.length;
  return pred.options.map((label, index) => {
    const count = pred.revealedPicks.filter((p) => p.optionIndex === index).length;
    return {
      index,
      label,
      count,
      pct: Math.round((count / total) * 100),
    };
  });
}

export const CORRECT_CALL_POINTS = 10;
export const STREAK_BONUS_EVERY = 3;
export const STREAK_BONUS_POINTS = 5;

export function isPredictionLocked(
  pred: Pick<Prediction, 'lockAt' | 'status'>,
  nowMs: number = Date.now()
): boolean {
  if (
    pred.status === 'locked' ||
    pred.status === 'pending_confirm' ||
    pred.status === 'disputed' ||
    pred.status === 'resolved'
  ) {
    return true;
  }
  const lockTs = new Date(pred.lockAt).getTime();
  if (Number.isNaN(lockTs)) return false;
  return nowMs >= lockTs;
}

export function getEffectiveStatus(
  pred: Pick<Prediction, 'lockAt' | 'status'>,
  nowMs: number = Date.now()
): Prediction['status'] {
  if (pred.status === 'open' && isPredictionLocked(pred, nowMs)) {
    return 'locked';
  }
  return pred.status;
}

/**
 * Strictly strips other members' picks until the prediction is locked.
 * The viewer can always see their OWN pick before lock, plus who has locked in.
 */
export function toPublicPredictionView(
  pred: Prediction,
  members: LeagueMember[],
  viewerMemberId: string | null,
  flagCount: number,
  nowMs: number = Date.now()
): PredictionPublicView {
  const memberName = new Map(members.map((m) => [m.id, m.displayName]));
  const locked = isPredictionLocked(pred, nowMs);
  const status = getEffectiveStatus(pred, nowMs);
  const myPick = viewerMemberId
    ? pred.picks.find((p) => p.memberId === viewerMemberId)
    : undefined;
  const myVote = viewerMemberId
    ? pred.votes.find((v) => v.memberId === viewerMemberId)?.vote ?? null
    : null;

  const revealedPicks = locked
    ? pred.picks.map((p) => ({
        memberId: p.memberId,
        displayName: memberName.get(p.memberId) ?? 'Member',
        optionIndex: p.optionIndex,
        optionLabel: pred.options[p.optionIndex] ?? 'Unknown option',
        updatedAt: p.updatedAt,
      }))
    : [];

  const confirmCount = pred.votes.filter((v) => v.vote === 'confirm').length;
  const disputeCount = pred.votes.filter((v) => v.vote === 'dispute').length;

  const pickedSet = new Set(pred.picks.map((p) => p.memberId));
  const waitingMemberNames = members
    .filter((m) => !pickedSet.has(m.id))
    .map((m) => m.displayName);

  const rawReactions = pred.reactions ?? {};
  const reactionCounts: Record<ReactionKey, number> = {
    sabi_ko_na: (rawReactions.sabi_ko_na ?? []).length,
    bold_call: (rawReactions.bold_call ?? []).length,
    sus: (rawReactions.sus ?? []).length,
  };
  const myReactions: ReactionKey[] = viewerMemberId
    ? REACTION_KEYS.filter((k) => (rawReactions[k] ?? []).includes(viewerMemberId))
    : [];

  return {
    id: pred.id,
    leagueId: pred.leagueId,
    createdByMemberId: pred.createdByMemberId,
    createdByName: memberName.get(pred.createdByMemberId) ?? 'Member',
    subjectMemberId: pred.subjectMemberId,
    subjectName: pred.subjectMemberId ? memberName.get(pred.subjectMemberId) ?? 'Member' : null,
    question: pred.question,
    options: [...pred.options],
    lockAt: pred.lockAt,
    isLocked: locked,
    status,
    proposedOptionIndex: pred.proposedOptionIndex,
    proposedByMemberId: pred.proposedByMemberId,
    proposedByName: pred.proposedByMemberId ? memberName.get(pred.proposedByMemberId) ?? 'Member' : null,
    resolvedOptionIndex: pred.resolvedOptionIndex,
    aiAssisted: pred.aiAssisted,
    isDemo: pred.isDemo,
    createdAt: pred.createdAt,
    updatedAt: pred.updatedAt,
    totalMembers: members.length,
    pickCount: pred.picks.length,
    pickedMemberIds: pred.picks.map((p) => p.memberId),
    myPickOptionIndex: myPick ? myPick.optionIndex : null,
    revealedPicks,
    votes: pred.votes.map((v) => ({
      memberId: v.memberId,
      displayName: memberName.get(v.memberId) ?? 'Member',
      vote: v.vote,
      note: v.note,
      createdAt: v.createdAt,
    })),
    confirmCount,
    disputeCount,
    myVote,
    flagCount,
    reactionCounts,
    myReactions,
    waitingMemberNames,
  };
}

/**
 * Pure leaderboard & streak calculator.
 * Only `status === 'resolved'` predictions count toward points and streaks.
 * Declined, disputed, and hidden predictions always award 0 points.
 */
export function computeLeaderboard(
  members: LeagueMember[],
  predictions: Prediction[]
): LeaderboardEntry[] {
  const resolvedChronological = predictions
    .filter((p) => p.status === 'resolved' && p.resolvedOptionIndex !== null)
    .sort((a, b) => new Date(a.lockAt).getTime() - new Date(b.lockAt).getTime());

  const entries: LeaderboardEntry[] = members.map((member) => {
    let points = 0;
    let correctCount = 0;
    let resolvedPicksCount = 0;
    let currentStreak = 0;
    let bestStreak = 0;

    for (const pred of resolvedChronological) {
      const pick = pred.picks.find((p) => p.memberId === member.id);
      if (!pick) continue;
      resolvedPicksCount += 1;
      if (pick.optionIndex === pred.resolvedOptionIndex) {
        correctCount += 1;
        currentStreak += 1;
        if (currentStreak > bestStreak) bestStreak = currentStreak;
        points += CORRECT_CALL_POINTS;
        if (currentStreak % STREAK_BONUS_EVERY === 0) {
          points += STREAK_BONUS_POINTS;
        }
      } else {
        currentStreak = 0;
      }
    }

    const accuracyPct =
      resolvedPicksCount > 0
        ? Math.round((correctCount / resolvedPicksCount) * 100)
        : 0;

    return {
      memberId: member.id,
      displayName: member.displayName,
      role: member.role,
      points,
      correctCount,
      resolvedPicksCount,
      currentStreak,
      bestStreak,
      accuracyPct,
    };
  });

  return entries.sort(
    (a, b) =>
      b.points - a.points ||
      b.currentStreak - a.currentStreak ||
      b.correctCount - a.correctCount ||
      a.displayName.localeCompare(b.displayName)
  );
}

export function formatDeadlineShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'No deadline';
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}
