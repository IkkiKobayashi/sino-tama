import { notFound } from 'next/navigation';
import { PredictionDetailClient } from '@/components/PredictionDetailClient';
import { getActiveMemberSession } from '@/lib/memberAuth';
import { getPublicPredictionById } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function PredictionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getActiveMemberSession();
  const prediction = await getPublicPredictionById(id, session.memberId);

  if (!prediction) {
    notFound();
  }

  return (
    <PredictionDetailClient
      initialPrediction={prediction}
      currentMemberId={session.memberId}
    />
  );
}
