import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createMemberToken,
  getActiveMemberSession,
  getDataMode,
  MEMBER_COOKIE_NAME,
} from '@/lib/memberAuth';
import {
  getLeagueSnapshot,
  joinLeagueByCode,
  leaveAndEraseMemberData,
  listPublicPredictions,
} from '@/lib/store';

const joinSchema = z.object({
  inviteCode: z.string().trim().min(4).max(20),
  displayName: z.string().trim().min(1).max(40),
});

export async function GET() {
  const session = await getActiveMemberSession();
  const { league, members, flags } = await getLeagueSnapshot(session.leagueId);
  const currentMember = members.find((m) => m.id === session.memberId) ?? null;
  const predictions = await listPublicPredictions(session.leagueId, session.memberId, true);
  return NextResponse.json({
    dataMode: getDataMode(),
    league,
    currentMember,
    members,
    flags,
    flaggedPredictions: predictions.filter((p) => p.flagCount > 0 || p.status === 'hidden'),
  });
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const parsed = joinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a valid invite code and nickname.' }, { status: 400 });
  }

  const joined = await joinLeagueByCode(parsed.data);
  if (!joined.ok) {
    return NextResponse.json({ error: joined.error }, { status: 400 });
  }

  const token = createMemberToken({
    memberId: joined.member.id,
    leagueId: joined.league.id,
    mode: getDataMode(),
  });
  const res = NextResponse.json({ ok: true, member: joined.member, league: joined.league }, { status: 201 });
  res.cookies.set(MEMBER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const session = await getActiveMemberSession();
  await leaveAndEraseMemberData(session.memberId, session.leagueId);
  const res = NextResponse.json({
    ok: true,
    message: 'Your picks, votes, flags, and membership were removed.',
  });
  res.cookies.set(MEMBER_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}
