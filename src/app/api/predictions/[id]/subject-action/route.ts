import { NextRequest, NextResponse } from 'next/server';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { performSubjectAction } from '@/lib/store';
import { subjectActionSchema } from '@/lib/types';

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

  const parsed = subjectActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Choose decline or delete.' }, { status: 400 });
  }

  const { id } = await context.params;
  const session = await getActiveMemberSession();
  const result = await performSubjectAction({
    predictionId: id,
    actorMemberId: session.memberId,
    action: parsed.data.action,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true, status: result.status });
}
