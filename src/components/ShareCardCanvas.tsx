'use client';

import { useState } from 'react';
import { Check, Copy, Download, Share2, Trophy } from 'lucide-react';
import type { LeaderboardEntry, PredictionPublicView } from '@/lib/types';
import { MemberAvatar } from './AvatarChip';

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
  const [sharedMsg, setSharedMsg] = useState<string | null>(null);

  const winners =
    props.kind === 'result'
      ? props.prediction.revealedPicks.filter(
          (p) => p.optionIndex === props.prediction.resolvedOptionIndex
        )
      : [];

  const outcomeLabel =
    props.kind === 'result' && props.prediction.resolvedOptionIndex !== null
      ? props.prediction.options[props.prediction.resolvedOptionIndex]
      : 'Pending';

  const summaryText =
    props.kind === 'result'
      ? `Sino Tama? Result\n"${props.prediction.question}"\nOutcome: ${outcomeLabel}\nWinners: ${
          winners.map((p) => p.displayName).join(', ') || 'None'
        }\n(Points only · No money)`
      : `Sino Tama? — ${props.leagueName}\n` +
        props.standings
          .slice(0, 5)
          .map((s, i) => `${i + 1}. ${s.displayName}: ${s.points} pts (streak ${s.currentStreak})`)
          .join('\n') +
        `\n(Points only · No money)`;

  function drawCardToCanvas(): HTMLCanvasElement | null {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#0F141B';
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.fillStyle = '#0D2E25';
    ctx.fillRect(0, 0, 1080, 210);
    ctx.fillStyle = '#16C488';
    ctx.fillRect(0, 206, 1080, 6);

    ctx.fillStyle = '#F3F6FA';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText('Sino Tama?', 72, 112);
    ctx.fillStyle = '#A7F3D0';
    ctx.font = '600 28px sans-serif';
    ctx.fillText('POINTS ONLY · NO MONEY · BARKADA LEAGUE', 72, 162);

    if (props.kind === 'result') {
      ctx.fillStyle = '#93A4B8';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('RESOLVED PREDICTION', 72, 290);

      ctx.fillStyle = '#F3F6FA';
      ctx.font = 'bold 52px sans-serif';
      const lines = wrapCanvasText(ctx, props.prediction.question, 936);
      let y = 370;
      for (const ln of lines.slice(0, 4)) {
        ctx.fillText(ln, 72, y);
        y += 66;
      }

      ctx.fillStyle = '#0E2B21';
      ctx.fillRect(72, y + 24, 936, 128);
      ctx.strokeStyle = '#16C488';
      ctx.lineWidth = 4;
      ctx.strokeRect(72, y + 24, 936, 128);
      ctx.fillStyle = '#6EE7B7';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('CONFIRMED OUTCOME', 108, y + 72);
      ctx.font = 'bold 44px sans-serif';
      ctx.fillText(outcomeLabel, 108, y + 126);

      ctx.fillStyle = '#F3F6FA';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(
        `Called it (+10 pts): ${winners.map((w) => w.displayName).join(', ') || 'None'}`,
        72,
        y + 228
      );
    } else {
      ctx.fillStyle = '#93A4B8';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(`STANDINGS · ${props.leagueName.toUpperCase()}`, 72, 290);

      let y = 365;
      props.standings.slice(0, 5).forEach((entry, idx) => {
        ctx.fillStyle = idx === 0 ? '#2B210E' : '#171F2A';
        ctx.fillRect(72, y, 936, 104);
        ctx.strokeStyle = idx === 0 ? '#C98212' : '#2A3647';
        ctx.lineWidth = 3;
        ctx.strokeRect(72, y, 936, 104);

        ctx.fillStyle = idx === 0 ? '#FCD34D' : '#3FE0A8';
        ctx.font = 'bold 40px sans-serif';
        ctx.fillText(`#${idx + 1}`, 104, y + 66);

        ctx.fillStyle = '#F3F6FA';
        ctx.font = 'bold 38px sans-serif';
        ctx.fillText(entry.displayName, 200, y + 66);

        ctx.fillStyle = idx === 0 ? '#FCD34D' : '#3FE0A8';
        ctx.font = 'bold 40px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`${entry.points} pts`, 972, y + 66);
        ctx.textAlign = 'left';
        y += 122;
      });
    }

    ctx.fillStyle = '#93A4B8';
    ctx.font = '600 24px sans-serif';
    ctx.fillText('Bragging rights only — generated locally on Sino Tama?', 72, 1018);

    return canvas;
  }

  function downloadPng() {
    const canvas = drawCardToCanvas();
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = props.kind === 'result' ? 'sino-tama-result.png' : 'sino-tama-standings.png';
    a.click();
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  }

  async function shareToGc() {
    const canvas = drawCardToCanvas();
    if (!canvas) return;
    const filename = props.kind === 'result' ? 'sino-tama-result.png' : 'sino-tama-standings.png';

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );
        if (blob) {
          const file = new File([blob], filename, { type: 'image/png' });
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ title: 'Sino Tama?', text: summaryText, files: [file] });
            return;
          }
        }
        await navigator.share({ title: 'Sino Tama?', text: summaryText });
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }

    // Fallback for desktop browsers without Web Share API
    downloadPng();
    try {
      await navigator.clipboard.writeText(summaryText);
    } catch {
      // ignore blocked clipboard
    }
    setSharedMsg('Saved PNG + copied!');
    setTimeout(() => setSharedMsg(null), 2500);
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summaryText);
    } catch {
      // ignore blocked clipboard
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <section className="st-card overflow-hidden border-[var(--brand-line)]">
      <div className="bg-[#0D2E25] border-b border-[var(--brand-line)] text-[#F3F6FA] px-4 py-3 flex items-center justify-between gap-2">
        <div className="st-display text-[16px] font-extrabold flex items-center gap-1.5">
          <Share2 size={16} aria-hidden="true" />
          <span>{props.kind === 'result' ? 'Shareable result card' : 'Shareable standings card'}</span>
        </div>
        <span className="text-[11px] font-bold text-[#A7F3D0] uppercase tracking-[0.06em]">
          1080×1080 PNG
        </span>
      </div>

      <div className="p-4 bg-[#0B1016] space-y-3">
        {/* Visual graphic card preview matching the exported PNG */}
        <div className="rounded-2xl overflow-hidden border-2 border-[#16C488] bg-[#0F141B] shadow-md max-w-[440px] mx-auto">
          <div className="bg-[#0D2E25] border-b border-[#16C488] text-[#F3F6FA] px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <div className="st-display text-[18px] font-extrabold leading-tight">Sino Tama?</div>
              <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#A7F3D0]">
                Points only · No money
              </div>
            </div>
            <Trophy size={20} className="text-[#F6C445]" aria-hidden="true" />
          </div>

          <div className="p-4 space-y-3">
            {props.kind === 'result' ? (
              <>
                <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
                  Resolved prediction
                </div>
                <div className="st-display text-[17px] font-extrabold leading-snug text-[var(--ink)]">
                  {props.prediction.question}
                </div>
                <div className="rounded-xl border-2 border-[#16C488] bg-[#0E2B21] px-3 py-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#6EE7B7]">
                    Confirmed outcome
                  </div>
                  <div className="st-display text-[16px] font-extrabold text-[#6EE7B7]">
                    {outcomeLabel}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="text-[12px] font-bold text-[var(--ink-2)]">Called it:</span>
                  {winners.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {winners.map((w) => (
                        <span key={w.memberId} className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-soft)] border border-[var(--line)] pl-0.5 pr-2 py-0.5 text-[11.5px] font-bold text-[var(--ink)]">
                          <MemberAvatar name={w.displayName} size={20} />
                          <span>{w.displayName}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[12px] text-[var(--muted)]">None this round</span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
                  {props.leagueName}
                </div>
                <div className="space-y-1.5">
                  {props.standings.slice(0, 5).map((entry, idx) => (
                    <div
                      key={entry.memberId}
                      className="rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-[12.5px]"
                      style={
                        idx === 0
                          ? { background: '#2B210E', borderColor: '#C98212' }
                          : { background: '#171F2A', borderColor: '#2A3647' }
                      }
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="st-display font-extrabold w-5" style={{ color: idx === 0 ? '#FCD34D' : '#3FE0A8' }}>
                          #{idx + 1}
                        </span>
                        <MemberAvatar name={entry.displayName} size={22} />
                        <span className="font-bold truncate text-[#F3F6FA]">{entry.displayName}</span>
                      </div>
                      <span className="st-display st-num font-extrabold shrink-0" style={{ color: idx === 0 ? '#FCD34D' : '#3FE0A8' }}>
                        {entry.points} pts
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="px-4 py-2 border-t border-dashed border-[var(--line)] text-[10.5px] text-[var(--muted)] text-center">
            Bragging rights only · Generated locally on Sino Tama?
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={shareToGc} className="st-btn st-btn-brand">
            {sharedMsg ? <Check size={16} aria-hidden="true" /> : <Share2 size={16} aria-hidden="true" />}
            <span>{sharedMsg ?? 'Share to GC'}</span>
          </button>
          <button type="button" onClick={downloadPng} className="st-btn st-btn-secondary">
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
