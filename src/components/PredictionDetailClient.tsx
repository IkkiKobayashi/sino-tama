'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Flag,
  Lock,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { formatDeadlineShort } from '@/lib/scoring';
import { STATUS_LABELS, type PredictionPublicView } from '@/lib/types';

export function PredictionDetailClient({
  initialPrediction,
  currentMemberId,
  extraShareSlot,
}: {
  initialPrediction: PredictionPublicView;
  currentMemberId: string;
  extraShareSlot?: React.ReactNode;
}) {
  const router = useRouter();
  const [pred, setPred] = useState<PredictionPublicView>(initialPrediction);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [disputeNote, setDisputeNote] = useState('');

  // Keep synced on Demo member switch
  const [prevInitial, setPrevInitial] = useState(initialPrediction);
  if (prevInitial !== initialPrediction) {
    setPrevInitial(initialPrediction);
    setPred(initialPrediction);
  }

  const isSubject = pred.subjectMemberId === currentMemberId;

  async function pickOption(optionIndex: number) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/predictions/${encodeURIComponent(pred.id)}/pick`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionIndex }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ text: data.error ?? 'Could not save pick.', ok: false });
      else {
        setPred(data.prediction as PredictionPublicView);
        setMsg({ text: 'Pick sealed! Hidden until deadline locks.', ok: true });
      }
    } finally {
      setBusy(false);
    }
  }

  async function propose(optionIndex: number) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/predictions/${encodeURIComponent(pred.id)}/propose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionIndex }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ text: data.error ?? 'Could not propose result.', ok: false });
      else {
        setPred(data.prediction as PredictionPublicView);
        setMsg({ text: 'Outcome proposed! Waiting for barkada confirm/dispute votes.', ok: true });
      }
    } finally {
      setBusy(false);
    }
  }

  async function castVote(vote: 'confirm' | 'dispute') {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/predictions/${encodeURIComponent(pred.id)}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vote, note: disputeNote.trim() || null }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ text: data.error ?? 'Could not record vote.', ok: false });
      else {
        const updated = data.prediction as PredictionPublicView;
        setPred(updated);
        setDisputeNote('');
        setMsg({
          text:
            updated.status === 'resolved'
              ? 'Confirmed! Points and streaks updated.'
              : updated.status === 'disputed'
                ? 'Marked as disputed — zero points until the barkada agrees.'
                : 'Vote saved.',
          ok: true,
        });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSubjectAction(action: 'decline' | 'delete') {
    setBusy(true);
    try {
      const res = await fetch(`/api/predictions/${encodeURIComponent(pred.id)}/subject-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ text: data.error ?? 'Not permitted.', ok: false });
      else {
        router.push('/');
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitFlag() {
    if (flagReason.trim().length < 3) {
      setMsg({ text: 'Write a short reason (at least 3 chars).', ok: false });
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/predictions/${encodeURIComponent(pred.id)}/flag`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: flagReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ text: data.error ?? 'Could not send flag.', ok: false });
      else {
        setPred((p) => ({ ...p, flagCount: data.flagCount ?? p.flagCount + 1 }));
        setFlagReason('');
        setFlagOpen(false);
        setMsg({ text: 'Prompt flagged for host review.', ok: true });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 st-rise max-w-[780px]">
      <Link href="/" className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[var(--brand)] no-underline hover:underline min-h-[36px]">
        <ArrowLeft size={15} aria-hidden="true" />
        <span>Back to feed</span>
      </Link>

      <article className="st-card p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`st-badge st-badge-${pred.status}`}>
              {pred.status === 'open' && <Lock size={12} aria-hidden="true" />}
              {STATUS_LABELS[pred.status]}
            </span>
            {pred.subjectName && <span className="st-badge st-badge-neutral">About: {pred.subjectName}</span>}
          </div>
          <span className="st-num text-[12.5px] text-[var(--muted)]">
            Locks {formatDeadlineShort(pred.lockAt)}
          </span>
        </div>

        <h1 className="m-0 text-[22px] sm:text-[26px] font-extrabold leading-snug text-[var(--ink)]">
          {pred.question}
        </h1>
        <p className="m-0 text-[13px] text-[var(--muted)]">
          Posted by <strong>{pred.createdByName}</strong> · Points only, no money.
        </p>

        {isSubject && (
          <div className="rounded-xl border border-[#F3B8B2] bg-[var(--dispute-bg)] p-3.5 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--dispute-fg)]">
              <ShieldAlert size={16} aria-hidden="true" />
              This prediction is about you. You can decline or delete it anytime.
            </span>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => handleSubjectAction('decline')} className="st-btn st-btn-secondary min-h-[38px] px-3 text-[13px]">
                Decline
              </button>
              <button type="button" disabled={busy} onClick={() => handleSubjectAction('delete')} className="st-btn st-btn-danger min-h-[38px] px-3 text-[13px]">
                <Trash2 size={14} aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        )}

        {msg && (
          <div
            role="status"
            className="rounded-xl border px-3.5 py-2.5 text-[13px] font-bold flex items-center gap-2"
            style={
              msg.ok
                ? { background: 'var(--win-bg)', borderColor: '#A6DDBD', color: 'var(--win-fg)' }
                : { background: 'var(--dispute-bg)', borderColor: '#F3B8B2', color: 'var(--dispute-fg)' }
            }
          >
            {msg.ok && <CheckCircle2 size={16} aria-hidden="true" />}
            <span>{msg.text}</span>
          </div>
        )}

        {/* Pre-lock state: sealed options */}
        {!pred.isLocked && (
          <section className="space-y-2.5">
            <div className="text-[13.5px] font-bold text-[var(--ink-2)] flex items-center gap-1.5">
              <Lock size={15} aria-hidden="true" />
              <span>Your pick stays sealed until {formatDeadlineShort(pred.lockAt)}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {pred.options.map((opt, idx) => {
                const picked = pred.myPickOptionIndex === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={busy}
                    onClick={() => pickOption(idx)}
                    className="min-h-[48px] px-4 py-2.5 rounded-xl border text-left text-[14px] font-bold cursor-pointer flex items-center justify-between gap-2"
                    style={
                      picked
                        ? { background: 'var(--brand)', color: '#FFFFFF', borderColor: 'var(--brand)' }
                        : { background: 'var(--surface-soft)', color: 'var(--ink)', borderColor: 'var(--line)' }
                    }
                  >
                    <span>{opt}</span>
                    {picked && <span className="text-[11.5px]">Your pick</span>}
                  </button>
                );
              })}
            </div>
            <p className="m-0 text-[12.5px] text-[var(--muted)] st-num">
              {pred.pickCount} of {pred.totalMembers} members locked in. Other picks are stripped server-side until lock.
            </p>
          </section>
        )}

        {/* Post-lock revealed picks */}
        {pred.isLocked && (
          <section className="space-y-2.5">
            <h2 className="m-0 text-[15.5px] font-extrabold text-[var(--ink)]">
              Revealed picks ({pred.revealedPicks.length})
            </h2>
            {pred.revealedPicks.length === 0 ? (
              <p className="m-0 text-[13px] text-[var(--muted)]">No picks were submitted before lock.</p>
            ) : (
              <div className="space-y-2">
                {pred.revealedPicks.map((rp) => {
                  const isWinner = pred.status === 'resolved' && rp.optionIndex === pred.resolvedOptionIndex;
                  return (
                    <div
                      key={rp.memberId}
                      className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-[13.5px]"
                      style={
                        isWinner
                          ? { background: 'var(--win-bg)', borderColor: '#A6DDBD', color: 'var(--win-fg)' }
                          : { background: 'var(--surface-soft)', borderColor: 'var(--line)' }
                      }
                    >
                      <span className="font-bold">{rp.displayName}</span>
                      <span className="font-bold">
                        {rp.optionLabel}
                        {isWinner ? ' (+10)' : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Post-lock propose / confirm / dispute voting */}
        {pred.isLocked && pred.status !== 'resolved' && pred.status !== 'declined' && (
          <section className="border-t border-[var(--line-soft)] pt-4 space-y-3">
            <h2 className="m-0 text-[15.5px] font-extrabold text-[var(--ink)]">
              Confirm result or dispute
            </h2>

            {pred.proposedOptionIndex === null ? (
              <div className="space-y-2">
                <p className="m-0 text-[13px] text-[var(--muted)]">
                  Pick what actually happened to start member confirmation:
                </p>
                <div className="flex flex-wrap gap-2">
                  {pred.options.map((opt, idx) => (
                    <button key={idx} type="button" disabled={busy} onClick={() => propose(idx)} className="st-btn st-btn-secondary min-h-[40px] text-[13px]">
                      Propose: {opt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--brand-line)] bg-[var(--brand-soft)] p-3.5 space-y-3">
                <div className="text-[13.5px] text-[var(--brand)]">
                  Proposed by <strong>{pred.proposedByName}</strong>:{' '}
                  <strong>{pred.options[pred.proposedOptionIndex]}</strong>
                </div>
                <div className="text-[12.5px] text-[var(--ink-2)] st-num">
                  {pred.confirmCount} confirm · {pred.disputeCount} dispute (2+ confirms with majority resolves; 2+ disputes or tie-break flags disputed)
                </div>

                <input
                  type="text"
                  className="st-input min-h-[40px] text-[14px]"
                  placeholder="Optional short note (e.g. 'Confirmed by GC screenshot')"
                  value={disputeNote}
                  onChange={(e) => setDisputeNote(e.target.value)}
                  maxLength={200}
                />

                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => castVote('confirm')} className="st-btn st-btn-win">
                    <ThumbsUp size={16} aria-hidden="true" />
                    <span>Confirm result</span>
                  </button>
                  <button type="button" disabled={busy} onClick={() => castVote('dispute')} className="st-btn st-btn-danger">
                    <ThumbsDown size={16} aria-hidden="true" />
                    <span>Dispute</span>
                  </button>
                </div>
              </div>
            )}

            {pred.votes.length > 0 && (
              <ul className="m-0 pl-5 text-[12.5px] text-[var(--muted)] space-y-1">
                {pred.votes.map((v) => (
                  <li key={v.memberId}>
                    <strong>{v.displayName}</strong> voted <strong>{v.vote}</strong>
                    {v.note ? ` — "${v.note}"` : ''}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {pred.status === 'resolved' && extraShareSlot}

        {/* Flag prompt */}
        <div className="pt-3 border-t border-[var(--line-soft)]">
          <button
            type="button"
            onClick={() => setFlagOpen((p) => !p)}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--muted)] bg-transparent border-0 p-1 -ml-1 cursor-pointer hover:text-[var(--ink)]"
          >
            <Flag size={14} aria-hidden="true" />
            <span>Flag prompt{pred.flagCount > 0 ? ` (${pred.flagCount})` : ''}</span>
          </button>

          {flagOpen && (
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                type="text"
                className="st-input flex-1 min-w-[200px]"
                placeholder="Reason (e.g. too personal, money topic)"
                value={flagReason}
                onChange={(e) => setFlagReason(e.target.value)}
                maxLength={240}
              />
              <button type="button" disabled={busy} onClick={submitFlag} className="st-btn st-btn-ink">
                Send flag
              </button>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
