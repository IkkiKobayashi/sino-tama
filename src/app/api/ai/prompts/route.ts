import { NextRequest, NextResponse } from 'next/server';
import { suggestLightPrompts } from '@/lib/aiPrompts';
import { checkRateLimit, getClientIpFromHeaders } from '@/lib/rateLimit';

export async function POST(req: NextRequest) {
  const ip = getClientIpFromHeaders(req.headers);
  const limit = checkRateLimit(`ai-prompts:${ip}`, 10, 10 * 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Please wait ${limit.retryAfterSeconds}s before requesting more ideas.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  let occasion = '';
  try {
    const body = (await req.json()) as { occasion?: unknown };
    if (typeof body.occasion === 'string') {
      occasion = body.occasion.slice(0, 300);
    }
  } catch {
    // Allow empty body
  }

  const result = await suggestLightPrompts(occasion);
  return NextResponse.json(result);
}
