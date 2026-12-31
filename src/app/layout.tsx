import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Quicksand } from 'next/font/google';
import { AppShell } from '@/components/AppShell';
import { getActiveMemberSession, getDataMode } from '@/lib/memberAuth';
import { getLeagueSnapshot } from '@/lib/store';
import './globals.css';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-bricolage',
  display: 'swap',
});

const quicksand = Quicksand({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-quicksand',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Sino Tama? — Private Barkada Predictions',
  description:
    'Private friendship prediction league with hidden picks, dispute votes, points, and streaks. Points only, no money.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Sino Tama?',
  },
};

export const viewport: Viewport = {
  themeColor: '#121923',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getActiveMemberSession();
  const { league, members } = await getLeagueSnapshot(session.leagueId);
  const currentMember = members.find((m) => m.id === session.memberId) ?? members[0] ?? null;

  return (
    <html lang="en" className={`${bricolage.variable} ${quicksand.variable}`}>
      <body>
        <AppShell
          dataMode={getDataMode()}
          leagueName={league?.name ?? 'Ligao Saturday Merienda'}
          members={members}
          currentMemberId={currentMember?.id ?? 'demo-m-jm'}
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}
