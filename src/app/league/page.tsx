import { LeagueClient } from '@/components/LeagueClient';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { getLeagueSnapshot, listPublicPredictions } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function LeaguePage() {
  const session = await getActiveMemberSession();
  const [{ league, members, flags }, predictions] = await Promise.all([
    getLeagueSnapshot(session.leagueId),
    listPublicPredictions(session.leagueId, session.memberId, true),
  ]);
  const currentMember = members.find((m) => m.id === session.memberId) ?? null;

  return (
    <LeagueClient
      league={league}
      members={members}
      currentMember={currentMember}
      flags={flags}
      flaggedPredictions={predictions.filter((p) => p.flagCount > 0 || p.status === 'hidden')}
    />
  );
}
