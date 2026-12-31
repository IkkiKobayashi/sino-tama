import { NextRequest, NextResponse } from 'next/server';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { proposeOutcome } from '@/lib/store';
import { proposeOutcomeSchema } from '@/lib/types';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = proposeOutcomeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Pick the actual outcome.' }, { status: 400 });
  }

  const { id } = await context.params;
  const session = await getActiveMemberSession();
  const result = await proposeOutcome({
    predictionId: id,
    memberId: session.memberId,
    optionIndex: parsed.data.optionIndex,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ prediction: result.view });
}
