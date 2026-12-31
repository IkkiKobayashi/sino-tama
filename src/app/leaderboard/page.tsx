import { LeaderboardClient } from '@/components/LeaderboardClient';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { getLeaderboardForLeague, getLeagueSnapshot } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function LeaderboardPage() {
  const session = await getActiveMemberSession();
  const [{ league }, standings] = await Promise.all([
    getLeagueSnapshot(session.leagueId),
    getLeaderboardForLeague(session.leagueId),
  ]);

  return (
    <LeaderboardClient
      leagueName={league?.name ?? 'Ligao Saturday Merienda'}
      standings={standings}
      currentMemberId={session.memberId}
    />
  );
}
