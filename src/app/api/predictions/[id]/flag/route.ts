import { NextRequest, NextResponse } from 'next/server';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { checkRateLimit, getClientIpFromHeaders } from '@/lib/rateLimit';
import { flagPrediction } from '@/lib/store';
import { flagPromptSchema } from '@/lib/types';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ip = getClientIpFromHeaders(req.headers);
  const limit = checkRateLimit(`flag-pred:${ip}`, 8, 10 * 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Please wait ${limit.retryAfterSeconds}s before flagging again.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = flagPromptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Add a short reason.' },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const session = await getActiveMemberSession();
  const result = await flagPrediction({
    predictionId: id,
    memberId: session.memberId,
    reason: parsed.data.reason,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true, flagCount: result.flagCount });
}
