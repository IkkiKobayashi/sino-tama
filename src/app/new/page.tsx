import { NewPredictionClient } from '@/components/NewPredictionClient';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { getLeagueSnapshot } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function NewPredictionPage() {
  const session = await getActiveMemberSession();
  const { members } = await getLeagueSnapshot(session.leagueId);
  return <NewPredictionClient members={members} />;
}
