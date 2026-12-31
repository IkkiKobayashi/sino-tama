import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { moderatePrediction } from '@/lib/store';

const modSchema = z.object({
  action: z.enum(['hide', 'restore', 'remove']),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = modSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Choose hide, restore, or remove.' }, { status: 400 });
  }

  const { id } = await context.params;
  const session = await getActiveMemberSession();
  const result = await moderatePrediction({
    predictionId: id,
    actorMemberId: session.memberId,
    action: parsed.data.action,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true });
}
