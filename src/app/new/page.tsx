import { NewPredictionClient } from '@/components/NewPredictionClient';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { getLeagueSnapshot } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function NewPredictionPage({
  searchParams,
}: {
  searchParams: Promise<{ about?: string }>;
}) {
  const sp = await searchParams;
  const session = await getActiveMemberSession();
  const { members } = await getLeagueSnapshot(session.leagueId);
  const validAbout =
    sp.about && members.some((m) => m.id === sp.about) ? sp.about : '';

  return (
    <NewPredictionClient
      members={members}
      initialSubjectMemberId={validAbout}
    />
  );
}
