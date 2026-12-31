import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createDemoSeed, type DemoStoreState } from './demoSeed';
import {
  computeLeaderboard,
  isPredictionLocked,
  toPublicPredictionView,
} from './scoring';
import type {
  LeaderboardEntry,
  League,
  LeagueMember,
  Prediction,
  PredictionPublicView,
  PromptFlag,
  ReactionKey,
} from './types';

function getDemoStorePath(): string {
  return process.env.DEMO_STORE_PATH?.trim() || path.join(process.cwd(), '.demo-data', 'store.json');
}

// Serialized async mutex preventing Windows NTFS EPERM concurrent rename races
let writeChain: Promise<unknown> = Promise.resolve();

async function writeDemoStore(state: DemoStoreState): Promise<void> {
  const filePath = getDemoStorePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const payload = JSON.stringify(state, null, 2);
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tmpPath, payload, 'utf8');
  try {
    await fs.rename(tmpPath, filePath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EPERM' || code === 'EBUSY') {
      await fs.unlink(tmpPath).catch(() => undefined);
      await fs.writeFile(filePath, payload, 'utf8');
    } else {
      await fs.unlink(tmpPath).catch(() => undefined);
      throw err;
    }
  }
}

async function readOrInitUnlocked(): Promise<DemoStoreState> {
  const filePath = getDemoStorePath();
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ filePath, 'utf8');
    return JSON.parse(raw) as DemoStoreState;
  } catch {
    const seed = createDemoSeed();
    await writeDemoStore(seed);
    return seed;
  }
}

async function ensureStore(): Promise<DemoStoreState> {
  const filePath = getDemoStorePath();
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ filePath, 'utf8');
    return JSON.parse(raw) as DemoStoreState;
  } catch {
    const next = writeChain.then(() => readOrInitUnlocked());
    writeChain = next.catch(() => undefined);
    return next;
  }
}

function withLock<T>(fn: (state: DemoStoreState) => Promise<T> | T): Promise<T> {
  const next = writeChain.then(async () => {
    const state = await readOrInitUnlocked();
    const result = await fn(state);
    await writeDemoStore(state);
    return result;
  });
  writeChain = next.catch(() => undefined);
  return next;
}

export async function getLeagueSnapshot(leagueId: string): Promise<{
  league: League | null;
  members: LeagueMember[];
  flags: PromptFlag[];
}> {
  const state = await ensureStore();
  const league = state.leagues.find((l) => l.id === leagueId) ?? state.leagues[0] ?? null;
  if (!league) return { league: null, members: [], flags: [] };
  const members = state.members.filter((m) => m.leagueId === league.id);
  const predIds = new Set(state.predictions.filter((p) => p.leagueId === league.id).map((p) => p.id));
  const flags = state.flags.filter((f) => predIds.has(f.predictionId));
  return { league, members, flags };
}

export async function listPublicPredictions(
  leagueId: string,
  viewerMemberId: string | null,
  includeHidden = false
): Promise<PredictionPublicView[]> {
  const state = await ensureStore();
  const members = state.members.filter((m) => m.leagueId === leagueId);
  const list = state.predictions
    .filter((p) => p.leagueId === leagueId)
    .filter((p) => includeHidden || (p.status !== 'hidden' && p.status !== 'declined'))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return list.map((p) => {
    const flagCount = state.flags.filter((f) => f.predictionId === p.id).length;
    return toPublicPredictionView(p, members, viewerMemberId, flagCount);
  });
}

export async function getPublicPredictionById(
  id: string,
  viewerMemberId: string | null
): Promise<PredictionPublicView | null> {
  const state = await ensureStore();
  const pred = state.predictions.find((p) => p.id === id);
  if (!pred || pred.status === 'hidden') return null;
  const members = state.members.filter((m) => m.leagueId === pred.leagueId);
  const flagCount = state.flags.filter((f) => f.predictionId === pred.id).length;
  return toPublicPredictionView(pred, members, viewerMemberId, flagCount);
}

export async function createPrediction(input: {
  leagueId: string;
  createdByMemberId: string;
  subjectMemberId?: string | null;
  question: string;
  options: string[];
  lockAt: string;
  aiAssisted?: boolean;
}): Promise<PredictionPublicView> {
  return withLock((state) => {
    const members = state.members.filter((m) => m.leagueId === input.leagueId);
    const now = new Date().toISOString();
    const record: Prediction = {
      id: `pred-${crypto.randomUUID().slice(0, 8)}`,
      leagueId: input.leagueId,
      createdByMemberId: input.createdByMemberId,
      subjectMemberId: input.subjectMemberId || null,
      question: input.question.trim(),
      options: input.options.map((o) => o.trim()),
      lockAt: input.lockAt,
      status: 'open',
      proposedOptionIndex: null,
      proposedByMemberId: null,
      resolvedOptionIndex: null,
      aiAssisted: Boolean(input.aiAssisted),
      isDemo: true,
      createdAt: now,
      updatedAt: now,
      picks: [],
      votes: [],
      reactions: { sabi_ko_na: [], bold_call: [], sus: [] },
    };
    state.predictions.unshift(record);
    return toPublicPredictionView(record, members, input.createdByMemberId, 0);
  });
}

export async function submitPick(input: {
  predictionId: string;
  memberId: string;
  optionIndex: number;
  nowMs?: number;
}): Promise<{ ok: true; view: PredictionPublicView } | { ok: false; status: number; error: string }> {
  return withLock((state) => {
    const pred = state.predictions.find((p) => p.id === input.predictionId);
    if (!pred || pred.status === 'hidden' || pred.status === 'declined') {
      return { ok: false, status: 404, error: 'Prediction not found.' };
    }
    if (isPredictionLocked(pred, input.nowMs ?? Date.now())) {
      return { ok: false, status: 400, error: 'This prediction is already locked. Picks cannot be changed.' };
    }
    if (input.optionIndex < 0 || input.optionIndex >= pred.options.length) {
      return { ok: false, status: 400, error: 'Choose one of the listed options.' };
    }
    const now = new Date().toISOString();
    const existing = pred.picks.find((p) => p.memberId === input.memberId);
    if (existing) {
      existing.optionIndex = input.optionIndex;
      existing.updatedAt = now;
    } else {
      pred.picks.push({
        id: `pick-${crypto.randomUUID().slice(0, 8)}`,
        predictionId: pred.id,
        memberId: input.memberId,
        optionIndex: input.optionIndex,
        createdAt: now,
        updatedAt: now,
      });
    }
    pred.updatedAt = now;
    const members = state.members.filter((m) => m.leagueId === pred.leagueId);
    const flagCount = state.flags.filter((f) => f.predictionId === pred.id).length;
    return { ok: true, view: toPublicPredictionView(pred, members, input.memberId, flagCount, input.nowMs) };
  });
}

export async function proposeOutcome(input: {
  predictionId: string;
  memberId: string;
  optionIndex: number;
  nowMs?: number;
}): Promise<{ ok: true; view: PredictionPublicView } | { ok: false; status: number; error: string }> {
  return withLock((state) => {
    const pred = state.predictions.find((p) => p.id === input.predictionId);
    if (!pred || pred.status === 'hidden' || pred.status === 'declined') {
      return { ok: false, status: 404, error: 'Prediction not found.' };
    }
    if (!isPredictionLocked(pred, input.nowMs ?? Date.now())) {
      return { ok: false, status: 400, error: 'Wait until the deadline locks before proposing a result.' };
    }
    if (pred.status === 'resolved') {
      return { ok: false, status: 400, error: 'This prediction is already resolved.' };
    }
    if (input.optionIndex < 0 || input.optionIndex >= pred.options.length) {
      return { ok: false, status: 400, error: 'Choose one of the listed options.' };
    }

    const now = new Date().toISOString();
    pred.proposedOptionIndex = input.optionIndex;
    pred.proposedByMemberId = input.memberId;
    pred.status = 'pending_confirm';
    // Reset votes when a fresh result is proposed
    pred.votes = [
      {
        id: `vote-${crypto.randomUUID().slice(0, 8)}`,
        predictionId: pred.id,
        memberId: input.memberId,
        vote: 'confirm',
        note: 'Proposed outcome.',
        createdAt: now,
      },
    ];
    pred.updatedAt = now;
    const members = state.members.filter((m) => m.leagueId === pred.leagueId);
    const flagCount = state.flags.filter((f) => f.predictionId === pred.id).length;
    return { ok: true, view: toPublicPredictionView(pred, members, input.memberId, flagCount, input.nowMs) };
  });
}

export async function voteOnResult(input: {
  predictionId: string;
  memberId: string;
  vote: 'confirm' | 'dispute';
  note?: string | null;
}): Promise<{ ok: true; view: PredictionPublicView } | { ok: false; status: number; error: string }> {
  return withLock((state) => {
    const pred = state.predictions.find((p) => p.id === input.predictionId);
    if (!pred || pred.status === 'hidden' || pred.status === 'declined') {
      return { ok: false, status: 404, error: 'Prediction not found.' };
    }
    if (pred.proposedOptionIndex === null || pred.status === 'resolved') {
      return { ok: false, status: 400, error: 'Propose an outcome first before voting.' };
    }
    const now = new Date().toISOString();
    const existing = pred.votes.find((v) => v.memberId === input.memberId);
    if (existing) {
      existing.vote = input.vote;
      existing.note = input.note ?? null;
      existing.createdAt = now;
    } else {
      pred.votes.push({
        id: `vote-${crypto.randomUUID().slice(0, 8)}`,
        predictionId: pred.id,
        memberId: input.memberId,
        vote: input.vote,
        note: input.note ?? null,
        createdAt: now,
      });
    }

    const confirms = pred.votes.filter((v) => v.vote === 'confirm').length;
    const disputes = pred.votes.filter((v) => v.vote === 'dispute').length;

    if (disputes >= 2 || disputes > confirms) {
      pred.status = 'disputed';
      pred.resolvedOptionIndex = null;
    } else if (confirms >= 2 && confirms > disputes) {
      pred.status = 'resolved';
      pred.resolvedOptionIndex = pred.proposedOptionIndex;
    } else {
      pred.status = 'pending_confirm';
    }
    pred.updatedAt = now;

    const members = state.members.filter((m) => m.leagueId === pred.leagueId);
    const flagCount = state.flags.filter((f) => f.predictionId === pred.id).length;
    return { ok: true, view: toPublicPredictionView(pred, members, input.memberId, flagCount) };
  });
}

export async function performSubjectAction(input: {
  predictionId: string;
  actorMemberId: string;
  action: 'decline' | 'delete';
}): Promise<{ ok: true; status: string } | { ok: false; status: number; error: string }> {
  return withLock((state) => {
    const idx = state.predictions.findIndex((p) => p.id === input.predictionId);
    if (idx === -1) return { ok: false, status: 404, error: 'Prediction not found.' };
    const pred = state.predictions[idx];
    const actor = state.members.find((m) => m.id === input.actorMemberId && m.leagueId === pred.leagueId);
    const isAuthorized =
      Boolean(actor) &&
      (pred.subjectMemberId === input.actorMemberId ||
        pred.createdByMemberId === input.actorMemberId ||
        actor?.role === 'host');

    if (!isAuthorized) {
      return {
        ok: false,
        status: 403,
        error: 'Only the person predicted, the creator, or the barkada host can decline or delete this.',
      };
    }

    if (input.action === 'delete') {
      state.predictions.splice(idx, 1);
      state.flags = state.flags.filter((f) => f.predictionId !== input.predictionId);
      return { ok: true, status: 'deleted' };
    }

    pred.status = 'declined';
    pred.picks = [];
    pred.votes = [];
    pred.resolvedOptionIndex = null;
    pred.updatedAt = new Date().toISOString();
    return { ok: true, status: 'declined' };
  });
}

export async function toggleReaction(input: {
  predictionId: string;
  memberId: string;
  reaction: ReactionKey;
}): Promise<{ ok: true; view: PredictionPublicView } | { ok: false; status: number; error: string }> {
  return withLock((state) => {
    const pred = state.predictions.find((p) => p.id === input.predictionId);
    if (!pred || pred.status === 'hidden' || pred.status === 'declined') {
      return { ok: false, status: 404, error: 'Prediction not found.' };
    }
    if (!pred.reactions) {
      pred.reactions = { sabi_ko_na: [], bold_call: [], sus: [] };
    }
    const list = pred.reactions[input.reaction] ?? [];
    if (list.includes(input.memberId)) {
      pred.reactions[input.reaction] = list.filter((id) => id !== input.memberId);
    } else {
      pred.reactions[input.reaction] = [...list, input.memberId];
    }
    const members = state.members.filter((m) => m.leagueId === pred.leagueId);
    const flagCount = state.flags.filter((f) => f.predictionId === pred.id).length;
    return { ok: true, view: toPublicPredictionView(pred, members, input.memberId, flagCount) };
  });
}

export async function flagPrediction(input: {
  predictionId: string;
  memberId: string;
  reason: string;
}): Promise<{ ok: true; flagCount: number } | { ok: false; status: number; error: string }> {
  return withLock((state) => {
    const pred = state.predictions.find((p) => p.id === input.predictionId);
    if (!pred) return { ok: false, status: 404, error: 'Prediction not found.' };
    state.flags.push({
      id: `flag-${crypto.randomUUID().slice(0, 8)}`,
      predictionId: input.predictionId,
      memberId: input.memberId,
      reason: input.reason.trim(),
      createdAt: new Date().toISOString(),
    });
    const flagCount = state.flags.filter((f) => f.predictionId === input.predictionId).length;
    return { ok: true, flagCount };
  });
}

export async function moderatePrediction(input: {
  predictionId: string;
  actorMemberId: string;
  action: 'hide' | 'restore' | 'remove';
}): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  return withLock((state) => {
    const idx = state.predictions.findIndex((p) => p.id === input.predictionId);
    if (idx === -1) return { ok: false, status: 404, error: 'Prediction not found.' };
    const pred = state.predictions[idx];
    const actor = state.members.find((m) => m.id === input.actorMemberId && m.leagueId === pred.leagueId);
    if (!actor || actor.role !== 'host') {
      return { ok: false, status: 403, error: 'Only the barkada host can moderate flagged prompts.' };
    }
    if (input.action === 'remove') {
      state.predictions.splice(idx, 1);
      state.flags = state.flags.filter((f) => f.predictionId !== input.predictionId);
      return { ok: true };
    }
    pred.status = input.action === 'hide' ? 'hidden' : 'open';
    pred.updatedAt = new Date().toISOString();
    return { ok: true };
  });
}

export async function getLeaderboardForLeague(leagueId: string): Promise<LeaderboardEntry[]> {
  const state = await ensureStore();
  const members = state.members.filter((m) => m.leagueId === leagueId);
  const preds = state.predictions.filter((p) => p.leagueId === leagueId);
  return computeLeaderboard(members, preds);
}

export async function joinLeagueByCode(input: {
  inviteCode: string;
  displayName: string;
}): Promise<{ ok: true; member: LeagueMember; league: League } | { ok: false; error: string }> {
  return withLock((state) => {
    const code = input.inviteCode.trim().toUpperCase();
    const league = state.leagues.find((l) => l.inviteCode.toUpperCase() === code);
    if (!league) return { ok: false, error: 'No barkada league matches that invite code.' };
    const cleanName = input.displayName.trim().slice(0, 40);
    if (!cleanName) return { ok: false, error: 'Enter your nickname first.' };
    const member: LeagueMember = {
      id: `m-${crypto.randomUUID().slice(0, 8)}`,
      leagueId: league.id,
      displayName: cleanName,
      role: 'member',
      createdAt: new Date().toISOString(),
    };
    state.members.push(member);
    return { ok: true, member, league };
  });
}

export async function leaveAndEraseMemberData(memberId: string, leagueId: string): Promise<{ ok: boolean }> {
  return withLock((state) => {
    for (const pred of state.predictions) {
      if (pred.leagueId !== leagueId) continue;
      pred.picks = pred.picks.filter((p) => p.memberId !== memberId);
      pred.votes = pred.votes.filter((v) => v.memberId !== memberId);
      if (pred.reactions) {
        for (const key of Object.keys(pred.reactions) as ReactionKey[]) {
          pred.reactions[key] = (pred.reactions[key] ?? []).filter((id) => id !== memberId);
        }
      }
    }
    state.flags = state.flags.filter((f) => f.memberId !== memberId);
    const before = state.members.length;
    state.members = state.members.filter((m) => !(m.id === memberId && m.leagueId === leagueId));
    return { ok: state.members.length < before };
  });
}
