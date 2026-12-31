import crypto from 'node:crypto';
import { cookies } from 'next/headers';

export const MEMBER_COOKIE_NAME = 'st_member_session';
export const DEFAULT_DEMO_MEMBER_ID = 'demo-m-jm';
export const DEFAULT_DEMO_LEAGUE_ID = 'demo-league-ligao';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface MemberSession {
  memberId: string;
  leagueId: string;
  mode: 'demo' | 'supabase';
  exp: number;
}

function getSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  const g = globalThis as typeof globalThis & { __stFallbackSecret?: string };
  if (!g.__stFallbackSecret) {
    g.__stFallbackSecret = crypto.randomBytes(32).toString('hex');
  }
  return g.__stFallbackSecret;
}

export function isSupabaseConfigured(): boolean {
  const forced = process.env.DATA_MODE?.trim().toLowerCase();
  if (forced === 'demo') return false;
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
  );
}

export function getDataMode(): 'demo' | 'supabase' {
  return isSupabaseConfigured() ? 'supabase' : 'demo';
}

function sign(payloadB64: string): string {
  return crypto.createHmac('sha256', getSecret()).update(payloadB64).digest('base64url');
}

export function createMemberToken(payload: Omit<MemberSession, 'exp'>): string {
  const full: MemberSession = { ...payload, exp: Date.now() + SESSION_TTL_MS };
  const b64 = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  return `${b64}.${sign(b64)}`;
}

export function verifyMemberToken(token: string | undefined | null): MemberSession | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  const expected = sign(b64);
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')) as MemberSession;
    if (!parsed.memberId || !parsed.leagueId) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getActiveMemberSession(): Promise<MemberSession> {
  const store = await cookies();
  const token = store.get(MEMBER_COOKIE_NAME)?.value;
  const verified = verifyMemberToken(token);
  if (verified) return verified;

  return {
    memberId: DEFAULT_DEMO_MEMBER_ID,
    leagueId: DEFAULT_DEMO_LEAGUE_ID,
    mode: getDataMode(),
    exp: Date.now() + SESSION_TTL_MS,
  };
}
