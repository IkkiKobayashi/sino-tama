import { NextResponse } from 'next/server';
import { getActiveMemberSession, getDataMode } from '@/lib/memberAuth';
import { getLeagueSnapshot } from '@/lib/store';

export async function GET() {
  const session = await getActiveMemberSession();
  const { league, members } = await getLeagueSnapshot(session.leagueId);
  const currentMember = members.find((m) => m.id === session.memberId) ?? members[0] ?? null;

  return NextResponse.json({
    dataMode: getDataMode(),
    league,
    currentMember,
    members,
  });
}
