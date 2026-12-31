import type { League, LeagueMember, Prediction, PromptFlag } from './types';

export interface DemoStoreState {
  leagues: League[];
  members: LeagueMember[];
  predictions: Prediction[];
  flags: PromptFlag[];
}

export function createDemoSeed(): DemoStoreState {
  const now = Date.now();
  const isoOffsetHours = (h: number) => new Date(now + h * 3600_000).toISOString();

  const leagueId = 'demo-league-ligao';
  const leagues: League[] = [
    {
      id: leagueId,
      name: 'Ligao Saturday Merienda',
      inviteCode: 'LIGAO-2026',
      isDemo: true,
      createdAt: isoOffsetHours(-240),
    },
  ];

  const members: LeagueMember[] = [
    { id: 'demo-m-jm', leagueId, displayName: 'JM', role: 'host', createdAt: isoOffsetHours(-240) },
    { id: 'demo-m-bea', leagueId, displayName: 'Bea', role: 'member', createdAt: isoOffsetHours(-238) },
    { id: 'demo-m-jomar', leagueId, displayName: 'Jomar', role: 'member', createdAt: isoOffsetHours(-236) },
    { id: 'demo-m-kyla', leagueId, displayName: 'Kyla', role: 'member', createdAt: isoOffsetHours(-230) },
    { id: 'demo-m-paolo', leagueId, displayName: 'Paolo', role: 'member', createdAt: isoOffsetHours(-228) },
  ];

  const predictions: Prediction[] = [
    {
      id: 'demo-pred-1',
      leagueId,
      createdByMemberId: 'demo-m-jm',
      subjectMemberId: 'demo-m-jomar',
      question: 'Aabot ba si Jomar bago mag-3:15 PM sa merienda sa plaza?',
      options: ['Oo, maaga siya', 'Sakto lang (3:15–3:25)', 'Late ulit past 3:25'],
      lockAt: isoOffsetHours(18),
      status: 'open',
      proposedOptionIndex: null,
      proposedByMemberId: null,
      resolvedOptionIndex: null,
      aiAssisted: false,
      isDemo: true,
      createdAt: isoOffsetHours(-4),
      updatedAt: isoOffsetHours(-2),
      picks: [
        {
          id: 'pick-1-jm',
          predictionId: 'demo-pred-1',
          memberId: 'demo-m-jm',
          optionIndex: 2,
          createdAt: isoOffsetHours(-3.5),
          updatedAt: isoOffsetHours(-3.5),
        },
        {
          id: 'pick-1-bea',
          predictionId: 'demo-pred-1',
          memberId: 'demo-m-bea',
          optionIndex: 0,
          createdAt: isoOffsetHours(-2),
          updatedAt: isoOffsetHours(-2),
        },
      ],
      votes: [],
      reactions: {
        sabi_ko_na: ['demo-m-bea'],
        bold_call: ['demo-m-jm'],
        sus: ['demo-m-paolo'],
      },
    },
    {
      id: 'demo-pred-2',
      leagueId,
      createdByMemberId: 'demo-m-bea',
      subjectMemberId: null,
      question: 'Uulan ba bago matapos ang Saturday walk sa Ligao?',
      options: ['Tuyo hanggang uwi', 'Ambon lang', 'Heavy downpour'],
      lockAt: isoOffsetHours(30),
      status: 'open',
      proposedOptionIndex: null,
      proposedByMemberId: null,
      resolvedOptionIndex: null,
      aiAssisted: true,
      isDemo: true,
      createdAt: isoOffsetHours(-6),
      updatedAt: isoOffsetHours(-5),
      picks: [
        {
          id: 'pick-2-paolo',
          predictionId: 'demo-pred-2',
          memberId: 'demo-m-paolo',
          optionIndex: 1,
          createdAt: isoOffsetHours(-5),
          updatedAt: isoOffsetHours(-5),
        },
      ],
      votes: [],
    },
    {
      id: 'demo-pred-3',
      leagueId,
      createdByMemberId: 'demo-m-kyla',
      subjectMemberId: null,
      question: 'Sino unang mag-o-order ng extra rice sa carinderia?',
      options: ['Paolo', 'Jomar', 'JM', 'Walang nag-extra rice'],
      lockAt: isoOffsetHours(-3),
      status: 'pending_confirm',
      proposedOptionIndex: 0,
      proposedByMemberId: 'demo-m-jm',
      resolvedOptionIndex: null,
      aiAssisted: false,
      isDemo: true,
      createdAt: isoOffsetHours(-28),
      updatedAt: isoOffsetHours(-1),
      picks: [
        { id: 'pick-3-jm', predictionId: 'demo-pred-3', memberId: 'demo-m-jm', optionIndex: 0, createdAt: isoOffsetHours(-20), updatedAt: isoOffsetHours(-20) },
        { id: 'pick-3-bea', predictionId: 'demo-pred-3', memberId: 'demo-m-bea', optionIndex: 0, createdAt: isoOffsetHours(-18), updatedAt: isoOffsetHours(-18) },
        { id: 'pick-3-jomar', predictionId: 'demo-pred-3', memberId: 'demo-m-jomar', optionIndex: 2, createdAt: isoOffsetHours(-15), updatedAt: isoOffsetHours(-15) },
        { id: 'pick-3-kyla', predictionId: 'demo-pred-3', memberId: 'demo-m-kyla', optionIndex: 1, createdAt: isoOffsetHours(-10), updatedAt: isoOffsetHours(-10) },
      ],
      votes: [
        {
          id: 'vote-3-jm',
          predictionId: 'demo-pred-3',
          memberId: 'demo-m-jm',
          vote: 'confirm',
          note: 'Paolo ordered first right after serving.',
          createdAt: isoOffsetHours(-1),
        },
      ],
      reactions: {
        sabi_ko_na: ['demo-m-bea', 'demo-m-kyla'],
        bold_call: [],
        sus: ['demo-m-jomar'],
      },
    },
    {
      id: 'demo-pred-4',
      leagueId,
      createdByMemberId: 'demo-m-jm',
      subjectMemberId: null,
      question: 'Magkaka-100+ messages ba ang GC bago mag-Friday night?',
      options: ['Oo, 100+ messages', 'Sakto lang (50–99)', 'Tahimik (< 50)'],
      lockAt: isoOffsetHours(-48),
      status: 'resolved',
      proposedOptionIndex: 0,
      proposedByMemberId: 'demo-m-bea',
      resolvedOptionIndex: 0,
      aiAssisted: false,
      isDemo: true,
      createdAt: isoOffsetHours(-96),
      updatedAt: isoOffsetHours(-44),
      picks: [
        { id: 'pick-4-jm', predictionId: 'demo-pred-4', memberId: 'demo-m-jm', optionIndex: 0, createdAt: isoOffsetHours(-80), updatedAt: isoOffsetHours(-80) },
        { id: 'pick-4-bea', predictionId: 'demo-pred-4', memberId: 'demo-m-bea', optionIndex: 0, createdAt: isoOffsetHours(-78), updatedAt: isoOffsetHours(-78) },
        { id: 'pick-4-jomar', predictionId: 'demo-pred-4', memberId: 'demo-m-jomar', optionIndex: 1, createdAt: isoOffsetHours(-75), updatedAt: isoOffsetHours(-75) },
        { id: 'pick-4-kyla', predictionId: 'demo-pred-4', memberId: 'demo-m-kyla', optionIndex: 0, createdAt: isoOffsetHours(-72), updatedAt: isoOffsetHours(-72) },
        { id: 'pick-4-paolo', predictionId: 'demo-pred-4', memberId: 'demo-m-paolo', optionIndex: 2, createdAt: isoOffsetHours(-70), updatedAt: isoOffsetHours(-70) },
      ],
      votes: [
        { id: 'vote-4-bea', predictionId: 'demo-pred-4', memberId: 'demo-m-bea', vote: 'confirm', note: null, createdAt: isoOffsetHours(-45) },
        { id: 'vote-4-kyla', predictionId: 'demo-pred-4', memberId: 'demo-m-kyla', vote: 'confirm', note: null, createdAt: isoOffsetHours(-44) },
      ],
      reactions: {
        sabi_ko_na: ['demo-m-jm', 'demo-m-bea', 'demo-m-kyla'],
        bold_call: ['demo-m-paolo'],
        sus: [],
      },
    },
    {
      id: 'demo-pred-0',
      leagueId,
      createdByMemberId: 'demo-m-paolo',
      subjectMemberId: null,
      question: 'Anong ulam unang mauubos sa Sabado lunch?',
      options: ['Bicol Express', 'Sisig', 'Laing'],
      lockAt: isoOffsetHours(-120),
      status: 'resolved',
      proposedOptionIndex: 1,
      proposedByMemberId: 'demo-m-paolo',
      resolvedOptionIndex: 1,
      aiAssisted: false,
      isDemo: true,
      createdAt: isoOffsetHours(-168),
      updatedAt: isoOffsetHours(-115),
      picks: [
        { id: 'pick-0-jm', predictionId: 'demo-pred-0', memberId: 'demo-m-jm', optionIndex: 1, createdAt: isoOffsetHours(-150), updatedAt: isoOffsetHours(-150) },
        { id: 'pick-0-bea', predictionId: 'demo-pred-0', memberId: 'demo-m-bea', optionIndex: 1, createdAt: isoOffsetHours(-148), updatedAt: isoOffsetHours(-148) },
        { id: 'pick-0-kyla', predictionId: 'demo-pred-0', memberId: 'demo-m-kyla', optionIndex: 0, createdAt: isoOffsetHours(-145), updatedAt: isoOffsetHours(-145) },
        { id: 'pick-0-paolo', predictionId: 'demo-pred-0', memberId: 'demo-m-paolo', optionIndex: 1, createdAt: isoOffsetHours(-142), updatedAt: isoOffsetHours(-142) },
      ],
      votes: [
        { id: 'vote-0-paolo', predictionId: 'demo-pred-0', memberId: 'demo-m-paolo', vote: 'confirm', note: null, createdAt: isoOffsetHours(-116) },
        { id: 'vote-0-jm', predictionId: 'demo-pred-0', memberId: 'demo-m-jm', vote: 'confirm', note: null, createdAt: isoOffsetHours(-115) },
      ],
    },
  ];

  return { leagues, members, predictions, flags: [] };
}
