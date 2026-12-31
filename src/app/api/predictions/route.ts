import { NextRequest, NextResponse } from 'next/server';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { checkRateLimit, getClientIpFromHeaders } from '@/lib/rateLimit';
import { validateSafePrompt } from '@/lib/safety';
import { createPrediction, listPublicPredictions } from '@/lib/store';
import { createPredictionSchema } from '@/lib/types';

export async function GET() {
  try {
    const session = await getActiveMemberSession();
    const predictions = await listPublicPredictions(session.leagueId, session.memberId, false);
    return NextResponse.json({ predictions });
  } catch (err) {
    console.error('[GET /api/predictions]', err);
    return NextResponse.json({ error: 'Could not load predictions.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const ip = getClientIpFromHeaders(req.headers);
  const limit = checkRateLimit(`create-pred:${ip}`, 8, 10 * 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many prompts created. Wait ${limit.retryAfterSeconds}s and try again.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = createPredictionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Check the prediction fields.' },
      { status: 400 }
    );
  }

  const safety = validateSafePrompt(parsed.data.question, parsed.data.options);
  if (!safety.safe) {
    return NextResponse.json({ error: safety.reason }, { status: 400 });
  }

  const lockTs = new Date(parsed.data.lockAt).getTime();
  if (Number.isNaN(lockTs) || lockTs <= Date.now()) {
    return NextResponse.json(
      { error: 'Choose a deadline in the future.' },
      { status: 400 }
    );
  }

  try {
    const session = await getActiveMemberSession();
    const prediction = await createPrediction({
      leagueId: session.leagueId,
      createdByMemberId: session.memberId,
      subjectMemberId: parsed.data.subjectMemberId ?? null,
      question: parsed.data.question,
      options: parsed.data.options,
      lockAt: new Date(lockTs).toISOString(),
      aiAssisted: parsed.data.aiAssisted,
    });
    return NextResponse.json({ prediction }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/predictions]', err);
    return NextResponse.json({ error: 'Could not create prediction.' }, { status: 500 });
  }
}
