'use client';

import { useState } from 'react';
import { Check, Copy, Download, Share2 } from 'lucide-react';
import type { LeaderboardEntry, PredictionPublicView } from '@/lib/types';

type ShareCardProps =
  | {
      kind: 'result';
      prediction: PredictionPublicView;
    }
  | {
      kind: 'standings';
      leagueName: string;
      standings: LeaderboardEntry[];
    };

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function ShareCardCanvas(props: ShareCardProps) {
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const summaryText =
    props.kind === 'result'
      ? `Sino Tama? Result\n"${props.prediction.question}"\nOutcome: ${
          props.prediction.resolvedOptionIndex !== null
            ? props.prediction.options[props.prediction.resolvedOptionIndex]
            : 'Pending'
        }\nWinners: ${
          props.prediction.revealedPicks
            .filter((p) => p.optionIndex === props.prediction.resolvedOptionIndex)
            .map((p) => p.displayName)
            .join(', ') || 'None'
        }\n(Points only · No money)`
      : `Sino Tama? — ${props.leagueName}\n` +
        props.standings
          .slice(0, 5)
          .map((s, i) => `${i + 1}. ${s.displayName}: ${s.points} pts (streak ${s.currentStreak})`)
          .join('\n') +
        `\n(Points only · No money)`;

  function downloadPng() {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Warm sunlit linen background
    ctx.fillStyle = '#FBF9F2';
    ctx.fillRect(0, 0, 1080, 1080);

    // Top plum header band
    ctx.fillStyle = '#5B2042';
    ctx.fillRect(0, 0, 1080, 210);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText('Sino Tama?', 72, 112);
    ctx.fillStyle = '#E8CEDA';
    ctx.font = '600 28px sans-serif';
    ctx.fillText('POINTS ONLY · NO MONEY · BARKADA LEAGUE', 72, 162);

    if (props.kind === 'result') {
      const winnerLabel =
        props.prediction.resolvedOptionIndex !== null
          ? props.prediction.options[props.prediction.resolvedOptionIndex]
          : 'Unresolved';
      const winners = props.prediction.revealedPicks
        .filter((p) => p.optionIndex === props.prediction.resolvedOptionIndex)
        .map((p) => p.displayName);

      ctx.fillStyle = '#665E57';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('RESOLVED PREDICTION', 72, 290);

      ctx.fillStyle = '#231F20';
      ctx.font = 'bold 52px sans-serif';
      const lines = wrapCanvasText(ctx, props.prediction.question, 936);
      let y = 370;
      for (const ln of lines.slice(0, 4)) {
        ctx.fillText(ln, 72, y);
        y += 66;
      }

      // Outcome pill box
      ctx.fillStyle = '#E2F6EA';
      ctx.fillRect(72, y + 24, 936, 128);
      ctx.strokeStyle = '#1B7A43';
      ctx.lineWidth = 4;
      ctx.strokeRect(72, y + 24, 936, 128);
      ctx.fillStyle = '#145E33';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('CONFIRMED OUTCOME', 108, y + 72);
      ctx.font = 'bold 44px sans-serif';
      ctx.fillText(winnerLabel, 108, y + 126);

      ctx.fillStyle = '#231F20';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(`Called it (+10 pts): ${winners.join(', ') || 'None'}`, 72, y + 228);
    } else {
      ctx.fillStyle = '#665E57';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(`STANDINGS · ${props.leagueName.toUpperCase()}`, 72, 290);

      let y = 365;
      props.standings.slice(0, 5).forEach((entry, idx) => {
        ctx.fillStyle = idx === 0 ? '#FEF4DA' : '#FFFFFF';
        ctx.fillRect(72, y, 936, 104);
        ctx.strokeStyle = idx === 0 ? '#B4690E' : '#E8E2D2';
        ctx.lineWidth = 3;
        ctx.strokeRect(72, y, 936, 104);

        ctx.fillStyle = '#5B2042';
        ctx.font = 'bold 40px sans-serif';
        ctx.fillText(`#${idx + 1}`, 104, y + 66);

        ctx.fillStyle = '#231F20';
        ctx.font = 'bold 38px sans-serif';
        ctx.fillText(entry.displayName, 200, y + 66);

        ctx.fillStyle = '#6B274F';
        ctx.font = 'bold 40px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${entry.points} pts`, 972, y + 66);
        ctx.textAlign = 'left';
        y += 122;
      });
    }

    ctx.fillStyle = '#665E57';
    ctx.font = '600 24px sans-serif';
    ctx.fillText('Bragging rights only — generated locally on Sino Tama?', 72, 1018);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = props.kind === 'result' ? 'sino-tama-result.png' : 'sino-tama-standings.png';
    a.click();
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summaryText);
    } catch {
      // Fallback ignored silently if clipboard blocked
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <section className="st-card overflow-hidden border-[#DFC9D6]">
      <div className="bg-[#5B2042] text-white px-4 py-3 flex items-center justify-between gap-2">
        <div>
          <div className="st-display text-[17px] font-extrabold leading-tight flex items-center gap-1.5">
            <Share2 size={16} aria-hidden="true" />
            <span>{props.kind === 'result' ? 'Shareable result card' : 'Shareable standings card'}</span>
          </div>
          <div className="text-[11.5px] text-[#E8CEDA]">Points only · No money · 1080×1080 PNG</div>
        </div>
      </div>

      <div className="p-4 space-y-3 bg-[#FBF9F2]">
        <div className="rounded-xl border border-[var(--line)] bg-white p-3.5 text-[13px] whitespace-pre-line text-[var(--ink-2)]">
          {summaryText}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={downloadPng} className="st-btn st-btn-brand">
            {downloaded ? <Check size={16} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
            <span>{downloaded ? 'Saved PNG' : 'Download PNG'}</span>
          </button>
          <button type="button" onClick={copySummary} className="st-btn st-btn-secondary">
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            <span>{copied ? 'Copied!' : 'Copy text'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
