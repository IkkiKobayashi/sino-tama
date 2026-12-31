import { FeedClient } from '@/components/FeedClient';
import { getActiveMemberSession } from '@/lib/memberAuth';
import {
  getLeaderboardForLeague,
  getLeagueSnapshot,
  listPublicPredictions,
} from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await getActiveMemberSession();
  const [{ members }, predictions, standings] = await Promise.all([
    getLeagueSnapshot(session.leagueId),
    listPublicPredictions(session.leagueId, session.memberId, false),
    getLeaderboardForLeague(session.leagueId),
  ]);
  const me = members.find((m) => m.id === session.memberId) ?? members[0];

  return (
    <FeedClient
      initialPredictions={predictions}
      standings={standings}
      members={members}
      currentMemberId={me?.id ?? 'demo-m-jm'}
      currentMemberName={me?.displayName ?? 'JM'}
    />
  );
}
