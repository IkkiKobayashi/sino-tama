import { NextResponse } from 'next/server';
import { getDataMode } from '@/lib/memberAuth';

export async function GET() {
  return NextResponse.json({
    ok: true,
    app: 'Sino Tama?',
    dataMode: getDataMode(),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3-flash-preview',
    timestamp: new Date().toISOString(),
  });
}
