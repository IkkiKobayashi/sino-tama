import { NextRequest, NextResponse } from 'next/server';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { voteOnResult } from '@/lib/store';
import { submitVoteSchema } from '@/lib/types';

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

  const parsed = submitVoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Choose confirm or dispute.' }, { status: 400 });
  }

  const { id } = await context.params;
  const session = await getActiveMemberSession();
  const result = await voteOnResult({
    predictionId: id,
    memberId: session.memberId,
    vote: parsed.data.vote,
    note: parsed.data.note ?? null,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ prediction: result.view });
}
