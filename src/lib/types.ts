import { z } from 'zod';

export const PREDICTION_STATUSES = [
  'open',
  'locked',
  'pending_confirm',
  'disputed',
  'resolved',
  'declined',
  'hidden',
] as const;
export type PredictionStatus = (typeof PREDICTION_STATUSES)[number];

export const REACTION_KEYS = ['sabi_ko_na', 'bold_call', 'sus'] as const;
export type ReactionKey = (typeof REACTION_KEYS)[number];

export const REACTION_LABELS: Record<ReactionKey, string> = {
  sabi_ko_na: 'Sabi ko na',
  bold_call: 'Bold call',
  sus: 'Sus',
};

export interface League {
  id: string;
  name: string;
  inviteCode: string;
  isDemo: boolean;
  createdAt: string;
}

export interface LeagueMember {
  id: string;
  leagueId: string;
  displayName: string;
  role: 'host' | 'member';
  createdAt: string;
}

export interface Pick {
  id: string;
  predictionId: string;
  memberId: string;
  optionIndex: number;
  createdAt: string;
  updatedAt: string;
}

export interface ResultVote {
  id: string;
  predictionId: string;
  memberId: string;
  vote: 'confirm' | 'dispute';
  note: string | null;
  createdAt: string;
}

export interface PromptFlag {
  id: string;
  predictionId: string;
  memberId: string;
  reason: string;
  createdAt: string;
}

export interface Prediction {
  id: string;
  leagueId: string;
  createdByMemberId: string;
  subjectMemberId: string | null;
  question: string;
  options: string[];
  lockAt: string; // ISO
  status: PredictionStatus;
  proposedOptionIndex: number | null;
  proposedByMemberId: string | null;
  resolvedOptionIndex: number | null;
  aiAssisted: boolean;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  picks: Pick[];
  votes: ResultVote[];
  reactions?: Partial<Record<ReactionKey, string[]>>;
}

/**
 * Sanitized API shape sent to browsers.
 * Before lockAt passes, `revealedPicks` is ALWAYS empty and `pickCount` +
 * `pickedMemberIds` only reveal WHO locked in a pick — NEVER WHAT they picked.
 */
export interface PredictionPublicView {
  id: string;
  leagueId: string;
  createdByMemberId: string;
  createdByName: string;
  subjectMemberId: string | null;
  subjectName: string | null;
  question: string;
  options: string[];
  lockAt: string;
  isLocked: boolean;
  status: PredictionStatus;
  proposedOptionIndex: number | null;
  proposedByMemberId: string | null;
  proposedByName: string | null;
  resolvedOptionIndex: number | null;
  aiAssisted: boolean;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  totalMembers: number;
  pickCount: number;
  pickedMemberIds: string[];
  myPickOptionIndex: number | null;
  revealedPicks: Array<{
    memberId: string;
    displayName: string;
    optionIndex: number;
    optionLabel: string;
    updatedAt: string;
  }>;
  votes: Array<{
    memberId: string;
    displayName: string;
    vote: 'confirm' | 'dispute';
    note: string | null;
    createdAt: string;
  }>;
  confirmCount: number;
  disputeCount: number;
  myVote: 'confirm' | 'dispute' | null;
  flagCount: number;
  reactionCounts: Record<ReactionKey, number>;
  myReactions: ReactionKey[];
  waitingMemberNames: string[];
}

export interface LeaderboardEntry {
  memberId: string;
  displayName: string;
  role: 'host' | 'member';
  points: number;
  correctCount: number;
  resolvedPicksCount: number;
  currentStreak: number;
  bestStreak: number;
  accuracyPct: number;
}

export interface AiPromptIdea {
  question: string;
  options: string[];
  suggestedWindow: string;
}

export const createPredictionSchema = z.object({
  question: z.string().trim().min(6, 'Question needs at least 6 characters.').max(180),
  options: z
    .array(z.string().trim().min(1, 'Option cannot be blank.').max(60))
    .min(2, 'Add at least 2 options.')
    .max(4, 'Keep it to 4 options max.'),
  lockAt: z.string().trim().min(10, 'Choose a deadline.'),
  subjectMemberId: z.string().trim().max(80).nullable().optional(),
  aiAssisted: z.boolean().optional().default(false),
});

export const submitPickSchema = z.object({
  optionIndex: z.number().int().min(0).max(3),
});

export const proposeOutcomeSchema = z.object({
  optionIndex: z.number().int().min(0).max(3),
});

export const submitVoteSchema = z.object({
  vote: z.enum(['confirm', 'dispute']),
  note: z.string().trim().max(200).nullable().optional(),
});

export const subjectActionSchema = z.object({
  action: z.enum(['decline', 'delete']),
});

export const flagPromptSchema = z.object({
  reason: z.string().trim().min(3, 'Add a short reason.').max(240),
});

export const toggleReactionSchema = z.object({
  reaction: z.enum(REACTION_KEYS),
});

export const STATUS_LABELS: Record<PredictionStatus, string> = {
  open: 'Open · hidden picks',
  locked: 'Locked · pick result',
  pending_confirm: 'Confirm or dispute',
  disputed: 'Disputed',
  resolved: 'Resolved',
  declined: 'Declined by subject',
  hidden: 'Hidden by host',
};
