import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemberToken, MEMBER_COOKIE_NAME } from '@/lib/memberAuth';
import { resetRateLimitsForTest } from '@/lib/rateLimit';

const mockCookiesGet = vi.fn<(name: string) => { value: string } | undefined>();

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => mockCookiesGet(name),
  })),
}));

import { POST as postPrediction } from '@/app/api/predictions/route';
import { POST as postReaction } from '@/app/api/predictions/[id]/react/route';
import { POST as postSubjectAction } from '@/app/api/predictions/[id]/subject-action/route';

let tempDir: string;

beforeEach(async () => {
  resetRateLimitsForTest();
  mockCookiesGet.mockReset();
  mockCookiesGet.mockReturnValue(undefined);
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'st-perm-test-'));
  process.env.DEMO_STORE_PATH = path.join(tempDir, 'store.json');
  process.env.DATA_MODE = 'demo';
});

afterEach(async () => {
  delete process.env.DEMO_STORE_PATH;
  await fs.rm(tempDir, { recursive: true, force: true });
});

describe('Route safety, authorization, and rate limits', () => {
  it('blocks unsafe prediction prompts (400) and rate-limits spam creation (429)', async () => {
    const unsafe = await postPrediction(
      new NextRequest('http://localhost:3005/api/predictions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.1' },
        body: JSON.stringify({
          question: 'Sino may utang pa sa GCash?',
          options: ['JM', 'Paolo'],
          lockAt: new Date(Date.now() + 7200_000).toISOString(),
        }),
      })
    );
    expect(unsafe.status).toBe(400);

    resetRateLimitsForTest();
    for (let i = 0; i < 8; i++) {
      const ok = await postPrediction(
        new NextRequest('http://localhost:3005/api/predictions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.9' },
          body: JSON.stringify({
            question: `Anong merienda bukas #${i + 1}?`,
            options: ['Kwek-kwek', 'Banana cue'],
            lockAt: new Date(Date.now() + 7200_000).toISOString(),
          }),
        })
      );
      expect(ok.status).toBe(201);
    }

    const limited = await postPrediction(
      new NextRequest('http://localhost:3005/api/predictions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.9' },
        body: JSON.stringify({
          question: 'Extra call past limit?',
          options: ['Oo', 'Hindi'],
          lockAt: new Date(Date.now() + 7200_000).toISOString(),
        }),
      })
    );
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('Retry-After'))).toBeGreaterThan(0);
  });

  it('returns 403 when an unrelated member tries to decline/delete someone elses prediction', async () => {
    const token = createMemberToken({
      memberId: 'demo-m-paolo',
      leagueId: 'demo-league-ligao',
      mode: 'demo',
    });
    mockCookiesGet.mockImplementation((name) =>
      name === MEMBER_COOKIE_NAME ? { value: token } : undefined
    );

    const res = await postSubjectAction(
      new NextRequest('http://localhost:3005/api/predictions/demo-pred-1/subject-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete' }),
      }),
      { params: Promise.resolve({ id: 'demo-pred-1' }) }
    );
    expect(res.status).toBe(403);
  });

  it('rate-limits spam reaction toggling after 30 requests per minute (429)', async () => {
    for (let i = 0; i < 30; i++) {
      const ok = await postReaction(
        new NextRequest('http://localhost:3005/api/predictions/demo-pred-2/react', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.42' },
          body: JSON.stringify({ reaction: 'bold_call' }),
        }),
        { params: Promise.resolve({ id: 'demo-pred-2' }) }
      );
      expect(ok.status).toBe(200);
    }

    const limited = await postReaction(
      new NextRequest('http://localhost:3005/api/predictions/demo-pred-2/react', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.42' },
        body: JSON.stringify({ reaction: 'bold_call' }),
      }),
      { params: Promise.resolve({ id: 'demo-pred-2' }) }
    );
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('Retry-After'))).toBeGreaterThan(0);
  });
});
