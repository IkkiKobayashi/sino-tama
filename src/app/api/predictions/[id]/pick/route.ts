import { NextRequest, NextResponse } from 'next/server';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { submitPick } from '@/lib/store';
import { submitPickSchema } from '@/lib/types';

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

  const parsed = submitPickSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Choose a valid option.' }, { status: 400 });
  }

  const { id } = await context.params;
  const session = await getActiveMemberSession();
  const result = await submitPick({
    predictionId: id,
    memberId: session.memberId,
    optionIndex: parsed.data.optionIndex,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ prediction: result.view });
}
