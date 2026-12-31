import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createMemberToken,
  getDataMode,
  MEMBER_COOKIE_NAME,
} from '@/lib/memberAuth';
import { getLeagueSnapshot } from '@/lib/store';

const switchSchema = z.object({
  memberId: z.string().trim().min(1),
});

export async function POST(req: NextRequest) {
  if (getDataMode() !== 'demo') {
    return NextResponse.json(
      { error: 'Demo member switcher is disabled outside Demo Mode.' },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = switchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Pick a member.' }, { status: 400 });
  }

  const { league, members } = await getLeagueSnapshot('demo-league-ligao');
  const member = members.find((m) => m.id === parsed.data.memberId);
  if (!league || !member) {
    return NextResponse.json({ error: 'Member not found.' }, { status: 404 });
  }

  const token = createMemberToken({
    memberId: member.id,
    leagueId: league.id,
    mode: 'demo',
  });

  const res = NextResponse.json({ ok: true, member });
  res.cookies.set(MEMBER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
