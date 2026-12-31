import { NextResponse } from 'next/server';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { getPublicPredictionById } from '@/lib/store';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getActiveMemberSession();
  const prediction = await getPublicPredictionById(id, session.memberId);
  if (!prediction) {
    return NextResponse.json({ error: 'Prediction not found.' }, { status: 404 });
  }
  return NextResponse.json({ prediction });
}
