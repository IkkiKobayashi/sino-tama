import { NextResponse } from 'next/server';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { getLeaderboardForLeague } from '@/lib/store';

export async function GET() {
  const session = await getActiveMemberSession();
  const standings = await getLeaderboardForLeague(session.leagueId);
  return NextResponse.json({ standings });
}
