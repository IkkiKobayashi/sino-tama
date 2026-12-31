import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { validateSafePrompt } from '@/lib/safety';
import {
  computeLeaderboard,
  computeOptionSplit,
  formatCountdownParts,
  toPublicPredictionView,
} from '@/lib/scoring';
import {
  createPrediction,
  flagPrediction,
  getLeagueSnapshot,
  leaveAndEraseMemberData,
  listPublicPredictions,
  performSubjectAction,
  proposeOutcome,
  submitPick,
  toggleReaction,
  voteOnResult,
} from '@/lib/store';
import type { Prediction } from '@/lib/types';

let tempDir: string;

beforeEach(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'st-core-test-'));
  process.env.DEMO_STORE_PATH = path.join(tempDir, 'store.json');
  process.env.DATA_MODE = 'demo';
});

afterEach(async () => {
  delete process.env.DEMO_STORE_PATH;
  await fs.rm(tempDir, { recursive: true, force: true });
});

describe('Safety blocklist (bodies, health, finances, relationships)', () => {
  it('blocks sensitive topics and allows light barkada prompts', () => {
    expect(validateSafePrompt('Sino tataba bago December?').safe).toBe(false);
    expect(validateSafePrompt('Will Paolo lose weight this month?').safe).toBe(false);
    expect(validateSafePrompt('Magkakalagnat ba si Kyla after rain?').safe).toBe(false);
    expect(validateSafePrompt('Sino may utang pa sa GCash?', ['₱100', '₱200']).safe).toBe(false);
    expect(validateSafePrompt('Maghihiwalay ba ang magjowa this year?').safe).toBe(false);

    expect(
      validateSafePrompt('Aabot ba si Jomar bago mag-3:15 PM sa plaza?', [
        'Maaga siya',
        'Sakto lang',
        'Late ulit',
      ]).safe
    ).toBe(true);
    expect(
      validateSafePrompt('Uulan ba bago matapos ang Saturday walk sa Ligao?').safe
    ).toBe(true);
  });
});

describe('Hidden picks until lock', () => {
  it('strips other members optionIndex before lock and reveals after lock', async () => {
    const { members } = await getLeagueSnapshot('demo-league-ligao');
    const pred: Prediction = {
      id: 'p-test',
      leagueId: 'demo-league-ligao',
      createdByMemberId: 'demo-m-jm',
      subjectMemberId: null,
      question: 'Sino unang mag-order ng sisig?',
      options: ['JM', 'Bea'],
      lockAt: new Date(Date.now() + 3600_000).toISOString(),
      status: 'open',
      proposedOptionIndex: null,
      proposedByMemberId: null,
      resolvedOptionIndex: null,
      aiAssisted: false,
      isDemo: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      picks: [
        { id: '1', predictionId: 'p-test', memberId: 'demo-m-jm', optionIndex: 0, createdAt: '', updatedAt: '' },
        { id: '2', predictionId: 'p-test', memberId: 'demo-m-bea', optionIndex: 1, createdAt: '', updatedAt: '' },
      ],
      votes: [],
    };

    const beforeLock = toPublicPredictionView(pred, members, 'demo-m-kyla', 0, Date.now());
    expect(beforeLock.isLocked).toBe(false);
    expect(beforeLock.pickCount).toBe(2);
    expect(beforeLock.myPickOptionIndex).toBeNull();
    expect(beforeLock.revealedPicks).toEqual([]);

    const ownerView = toPublicPredictionView(pred, members, 'demo-m-jm', 0, Date.now());
    expect(ownerView.myPickOptionIndex).toBe(0);
    expect(ownerView.revealedPicks).toEqual([]);

    const afterLock = toPublicPredictionView(pred, members, 'demo-m-kyla', 0, Date.now() + 7200_000);
    expect(afterLock.isLocked).toBe(true);
    expect(afterLock.revealedPicks).toHaveLength(2);
  });
});

describe('Store concurrency, dispute voting, scoring, and subject consent', () => {
  it('handles concurrent cold-start reads safely', async () => {
    const [snap, preds] = await Promise.all([
      getLeagueSnapshot('demo-league-ligao'),
      listPublicPredictions('demo-league-ligao', 'demo-m-jm'),
    ]);
    expect(snap.members).toHaveLength(5);
    expect(preds.length).toBeGreaterThanOrEqual(4);
  });

  it('transitions through propose -> dispute -> confirm -> resolve cleanly', async () => {
    const created = await createPrediction({
      leagueId: 'demo-league-ligao',
      createdByMemberId: 'demo-m-jm',
      question: 'Sino magdadala ng extra tubig?',
      options: ['Paolo', 'Bea'],
      lockAt: new Date(Date.now() + 3600_000).toISOString(),
    });
    const future = Date.now() + 7200_000;
    const p1 = await submitPick({ predictionId: created.id, memberId: 'demo-m-jm', optionIndex: 0 });
    expect(p1.ok).toBe(true);

    const late = await submitPick({
      predictionId: created.id,
      memberId: 'demo-m-bea',
      optionIndex: 1,
      nowMs: future,
    });
    expect(late.ok).toBe(false);

    const prop = await proposeOutcome({
      predictionId: created.id,
      memberId: 'demo-m-jm',
      optionIndex: 0,
      nowMs: future,
    });
    expect(prop.ok).toBe(true);

    // 2 disputes override 1 confirm -> disputed
    await voteOnResult({ predictionId: created.id, memberId: 'demo-m-bea', vote: 'dispute' });
    const disp = await voteOnResult({ predictionId: created.id, memberId: 'demo-m-kyla', vote: 'dispute' });
    expect(disp.ok && disp.view.status).toBe('disputed');

    // Fresh proposal confirmed by 2 members -> resolved
    await proposeOutcome({
      predictionId: created.id,
      memberId: 'demo-m-bea',
      optionIndex: 0,
      nowMs: future,
    });
    const res = await voteOnResult({ predictionId: created.id, memberId: 'demo-m-kyla', vote: 'confirm' });
    expect(res.ok && res.view.status).toBe('resolved');
  });

  it('awards +10 per correct call and +5 bonus on 3-in-a-row streaks', () => {
    const members = [
      { id: 'm1', leagueId: 'l1', displayName: 'JM', role: 'host' as const, createdAt: '' },
    ];
    const makeResolved = (i: number, pickIdx: number, winIdx: number): Prediction => ({
      id: `r${i}`,
      leagueId: 'l1',
      createdByMemberId: 'm1',
      subjectMemberId: null,
      question: `Q${i}`,
      options: ['A', 'B'],
      lockAt: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
      status: 'resolved',
      proposedOptionIndex: winIdx,
      proposedByMemberId: 'm1',
      resolvedOptionIndex: winIdx,
      aiAssisted: false,
      isDemo: true,
      createdAt: '',
      updatedAt: '',
      picks: [{ id: `pk${i}`, predictionId: `r${i}`, memberId: 'm1', optionIndex: pickIdx, createdAt: '', updatedAt: '' }],
      votes: [],
    });

    const board = computeLeaderboard(members, [
      makeResolved(1, 0, 0),
      makeResolved(2, 1, 1),
      makeResolved(3, 0, 0),
    ]);
    expect(board[0].points).toBe(35); // 10 + 10 + 10 + 5 streak bonus
    expect(board[0].currentStreak).toBe(3);
  });

  it('allows tagged subject to decline and clears picks, while blocking unrelated member', async () => {
    const blocked = await performSubjectAction({
      predictionId: 'demo-pred-1',
      actorMemberId: 'demo-m-paolo',
      action: 'decline',
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.status).toBe(403);

    const allowed = await performSubjectAction({
      predictionId: 'demo-pred-1',
      actorMemberId: 'demo-m-jomar',
      action: 'decline',
    });
    expect(allowed.ok).toBe(true);
    const list = await listPublicPredictions('demo-league-ligao', 'demo-m-jm', false);
    expect(list.some((p) => p.id === 'demo-pred-1')).toBe(false);
  });
});

describe('WagerLab redesign helpers (reactions, countdowns, option splits)', () => {
  it('toggles member reactions on and off cleanly', async () => {
    const added = await toggleReaction({
      predictionId: 'demo-pred-2',
      memberId: 'demo-m-jm',
      reaction: 'bold_call',
    });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.view.myReactions).toContain('bold_call');
    const afterAddCount = added.view.reactionCounts.bold_call;

    const addedSecond = await toggleReaction({
      predictionId: 'demo-pred-2',
      memberId: 'demo-m-bea',
      reaction: 'bold_call',
    });
    expect(addedSecond.ok).toBe(true);
    if (!addedSecond.ok) return;
    expect(addedSecond.view.reactionCounts.bold_call).toBe(afterAddCount + 1);

    const removed = await toggleReaction({
      predictionId: 'demo-pred-2',
      memberId: 'demo-m-jm',
      reaction: 'bold_call',
    });
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.view.myReactions).not.toContain('bold_call');
    expect(removed.view.reactionCounts.bold_call).toBe(afterAddCount);
  });

  it('formats countdown parts for past, urgent (<1h), hours, and days', () => {
    const now = Date.UTC(2026, 11, 31, 6, 0, 0);

    expect(formatCountdownParts(new Date(now - 5_000).toISOString(), now)).toEqual({
      locked: true,
      label: 'Locked',
      urgent: false,
    });

    const underHour = formatCountdownParts(new Date(now + (14 * 60 + 5) * 1000).toISOString(), now);
    expect(underHour).toEqual({
      locked: false,
      label: '14m 05s',
      urgent: true,
    });

    const hoursAhead = formatCountdownParts(
      new Date(now + (2 * 3600 + 3 * 60 + 9) * 1000).toISOString(),
      now
    );
    expect(hoursAhead).toEqual({
      locked: false,
      label: '2h 03m 09s',
      urgent: false,
    });

    const daysAhead = formatCountdownParts(
      new Date(now + (2 * 86400 + 5 * 3600 + 7 * 60) * 1000).toISOString(),
      now
    );
    expect(daysAhead).toEqual({
      locked: false,
      label: '2d 5h 07m',
      urgent: false,
    });
  });

  it('returns empty option split before lock and accurate percentages after lock', () => {
    const baseOptions = ['Maaga siya', 'Sakto lang', 'Late ulit'];
    const revealedPicks = [
      { memberId: 'm1', displayName: 'JM', optionIndex: 0, optionLabel: 'Maaga siya', updatedAt: '' },
      { memberId: 'm2', displayName: 'Bea', optionIndex: 0, optionLabel: 'Maaga siya', updatedAt: '' },
      { memberId: 'm3', displayName: 'Jomar', optionIndex: 2, optionLabel: 'Late ulit', updatedAt: '' },
      { memberId: 'm4', displayName: 'Kyla', optionIndex: 0, optionLabel: 'Maaga siya', updatedAt: '' },
    ];

    expect(
      computeOptionSplit({
        isLocked: false,
        options: baseOptions,
        revealedPicks,
      })
    ).toEqual([]);

    expect(
      computeOptionSplit({
        isLocked: true,
        options: baseOptions,
        revealedPicks: [],
      })
    ).toEqual([]);

    expect(
      computeOptionSplit({
        isLocked: true,
        options: baseOptions,
        revealedPicks,
      })
    ).toEqual([
      { index: 0, label: 'Maaga siya', count: 3, pct: 75 },
      { index: 1, label: 'Sakto lang', count: 0, pct: 0 },
      { index: 2, label: 'Late ulit', count: 1, pct: 25 },
    ]);
  });

  it('erases picks, votes, flags, reactions, and membership on leaveAndEraseMemberData', async () => {
    await toggleReaction({
      predictionId: 'demo-pred-2',
      memberId: 'demo-m-bea',
      reaction: 'bold_call',
    });
    await flagPrediction({
      predictionId: 'demo-pred-2',
      memberId: 'demo-m-bea',
      reason: 'Duplicate test prompt',
    });

    const erased = await leaveAndEraseMemberData('demo-m-bea', 'demo-league-ligao');
    expect(erased).toEqual({ ok: true });

    const snap = await getLeagueSnapshot('demo-league-ligao');
    expect(snap.members.some((m) => m.id === 'demo-m-bea')).toBe(false);
    expect(snap.flags.some((f) => f.memberId === 'demo-m-bea')).toBe(false);

    const preds = await listPublicPredictions('demo-league-ligao', 'demo-m-jm', true);
    const pred1 = preds.find((p) => p.id === 'demo-pred-1');
    const pred2 = preds.find((p) => p.id === 'demo-pred-2');
    const pred4 = preds.find((p) => p.id === 'demo-pred-4');

    expect(pred1?.pickedMemberIds).not.toContain('demo-m-bea');
    expect(pred1?.reactionCounts.sabi_ko_na).toBe(0);
    expect(pred2?.reactionCounts.bold_call).toBe(0);
    expect(pred4?.votes.some((v) => v.memberId === 'demo-m-bea')).toBe(false);
    expect(pred4?.reactionCounts.sabi_ko_na).toBe(2);
  });
});
