import type {
  LeaderboardEntry,
  LeagueMember,
  Prediction,
  PredictionPublicView,
} from './types';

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
