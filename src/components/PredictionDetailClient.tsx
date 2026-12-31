'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Lock,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { computeOptionSplit } from '@/lib/scoring';
import { STATUS_LABELS, type PredictionPublicView } from '@/lib/types';
import { MemberAvatar } from './AvatarChip';
import { CountdownBadge } from './CountdownBadge';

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
  // Interactive tap-to-flip ballot state for revealed picks
  const [flippedIds, setFlippedIds] = useState<string[]>(() =>
    initialPrediction.status === 'resolved'
      ? initialPrediction.revealedPicks.map((p) => p.memberId)
      : []
  );

  const [prevInitial, setPrevInitial] = useState(initialPrediction);
  if (prevInitial !== initialPrediction) {
    setPrevInitial(initialPrediction);
    setPred(initialPrediction);
  }

  const isSubject = pred.subjectMemberId === currentMemberId;
  const splits = computeOptionSplit(pred);
  const totalVotes = pred.confirmCount + pred.disputeCount;
  const confirmPct = totalVotes > 0 ? Math.round((pred.confirmCount / totalVotes) * 100) : 50;
  const disputePct = totalVotes > 0 ? 100 - confirmPct : 50;
  const allFlipped =
    pred.revealedPicks.length > 0 && flippedIds.length >= pred.revealedPicks.length;

  function toggleFlip(memberId: string) {
    setFlippedIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  }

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

      <article className="st-card overflow-hidden">
        {/* Ticket header strip */}
        <div className="px-4 sm:px-6 py-3 bg-[#0D2E25] border-b border-[var(--brand-line)] text-[#F3F6FA] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11.5px] font-bold">
              {!pred.isLocked && <Lock size={12} aria-hidden="true" />}
              {STATUS_LABELS[pred.status]}
            </span>
            {pred.subjectName && (
              <span className="inline-flex items-center rounded-full bg-[#F6C445] text-[#1C1404] px-2.5 py-0.5 text-[11.5px] font-extrabold">
                About {pred.subjectName}
              </span>
            )}
          </div>
          <CountdownBadge lockAt={pred.lockAt} tone="dark" />
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div>
            <h1 className="m-0 text-[21px] sm:text-[26px] font-extrabold leading-snug text-[var(--ink)]">
              {pred.question}
            </h1>
            <p className="m-0 mt-1 text-[13px] text-[var(--muted)]">
              Posted by <strong>{pred.createdByName}</strong> · Points only, no money.
            </p>
          </div>

          {isSubject && (
            <div className="rounded-xl border border-[var(--dispute-line)] bg-[var(--dispute-bg)] p-3.5 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--dispute-fg)]">
                <ShieldAlert size={16} aria-hidden="true" />
                This prediction is about you. Decline or delete anytime.
              </span>
              <div className="flex gap-2">
                <button type="button" disabled={busy} onClick={() => handleSubjectAction('decline')} className="st-btn st-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 text-[13px]">
                  Decline
                </button>
                <button type="button" disabled={busy} onClick={() => handleSubjectAction('delete')} className="st-btn st-btn-danger min-h-[44px] sm:min-h-[38px] px-3 text-[13px]">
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
                  ? { background: 'var(--win-bg)', borderColor: 'var(--win-line)', color: 'var(--win-fg)' }
                  : { background: 'var(--dispute-bg)', borderColor: 'var(--dispute-line)', color: 'var(--dispute-fg)' }
              }
            >
              {msg.ok && <CheckCircle2 size={16} aria-hidden="true" />}
              <span>{msg.text}</span>
            </div>
          )}

          {/* Pre-lock state */}
          {!pred.isLocked && (
            <section className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {pred.options.map((opt, idx) => {
                  const picked = pred.myPickOptionIndex === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={busy}
                      onClick={() => pickOption(idx)}
                      className="min-h-[52px] px-4 py-2.5 rounded-xl border-2 text-left text-[14px] font-bold cursor-pointer flex items-center justify-between gap-2 transition-colors"
                      style={
                        picked
                          ? { background: 'var(--brand)', color: 'var(--brand-ink)', borderColor: 'var(--brand)' }
                          : { background: 'var(--surface-soft)', color: 'var(--ink)', borderColor: 'var(--line)' }
                      }
                    >
                      <span>{opt}</span>
                      {picked && <span className="st-seal-stamp shrink-0">Sealed</span>}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--muted)]">
                <strong className="text-[var(--ink-2)]">Sealed until lock:</strong> {pred.pickCount} of {pred.totalMembers} locked in.
                {pred.waitingMemberNames.length > 0 && (
                  <span> Waiting on: {pred.waitingMemberNames.join(', ')}.</span>
                )}
              </div>
            </section>
          )}

          {/* Post-lock Tap-to-Flip Reveal Cards */}
          {pred.isLocked && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="m-0 text-[16px] font-extrabold text-[var(--ink)]">
                  Tap-to-flip ballot reveal ({pred.revealedPicks.length})
                </h2>
                {pred.revealedPicks.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setFlippedIds(allFlipped ? [] : pred.revealedPicks.map((r) => r.memberId))
                    }
                    className="st-btn st-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 text-[12.5px]"
                  >
                    {allFlipped ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                    <span>{allFlipped ? 'Re-seal all' : 'Reveal all'}</span>
                  </button>
                )}
              </div>

              {pred.revealedPicks.length === 0 ? (
                <p className="m-0 text-[13px] text-[var(--muted)]">No picks were submitted before lock.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {pred.revealedPicks.map((rp) => {
                    const isFlipped = flippedIds.includes(rp.memberId);
                    const isWinner = pred.status === 'resolved' && rp.optionIndex === pred.resolvedOptionIndex;
                    return (
                      <button
                        key={rp.memberId}
                        type="button"
                        onClick={() => toggleFlip(rp.memberId)}
                        className="st-flip-btn"
                        aria-label={
                          isFlipped
                            ? `${rp.displayName} picked ${rp.optionLabel}`
                            : `Tap to reveal ${rp.displayName}'s pick`
                        }
                      >
                        <div className="st-flip-inner" data-flipped={isFlipped ? 'true' : 'false'}>
                          {/* Front: sealed envelope ballot */}
                          <div
                            className="st-flip-face border-2 border-dashed border-[#C98212]"
                            style={{ background: '#2B210E', color: '#FCD34D' }}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <MemberAvatar name={rp.displayName} size={28} showLock />
                              <span className="font-extrabold truncate">{rp.displayName}</span>
                            </div>
                            <span className="inline-flex items-center gap-1 text-[11.5px] font-extrabold uppercase tracking-[0.05em] shrink-0">
                              <Lock size={12} aria-hidden="true" />
                              Tap to flip
                            </span>
                          </div>
                          {/* Back: revealed choice */}
                          <div
                            className="st-flip-face st-flip-back border-2"
                            style={
                              isWinner
                                ? { background: 'var(--win-bg)', borderColor: 'var(--win-bar)', color: 'var(--win-fg)' }
                                : { background: 'var(--surface-soft)', borderColor: 'var(--brand)', color: 'var(--ink)' }
                            }
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <MemberAvatar name={rp.displayName} size={28} />
                              <span className="font-extrabold truncate">{rp.displayName}</span>
                            </div>
                            <span className="text-[12.5px] font-extrabold truncate text-right">
                              {rp.optionLabel}{isWinner ? ' (+10)' : ''}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Horizontal pick split */}
              {splits.length > 0 && (
                <div className="rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] p-3.5 space-y-2">
                  <div className="text-[12px] font-extrabold uppercase tracking-[0.06em] text-[var(--muted)]">
                    Barkada pick split
                  </div>
                  {splits.map((s) => {
                    const isWin = pred.status === 'resolved' && s.index === pred.resolvedOptionIndex;
                    return (
                      <div key={s.index} className="space-y-1">
                        <div className="flex justify-between text-[12.5px] font-bold">
                          <span style={{ color: isWin ? 'var(--win-fg)' : 'var(--ink)' }}>{s.label}</span>
                          <span className="st-num text-[var(--muted)]">{s.pct}% ({s.count})</span>
                        </div>
                        <div className="st-split-track">
                          <div
                            className="st-split-fill"
                            style={{ width: `${s.pct}%`, background: isWin ? 'var(--win-bar)' : 'var(--brand)' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Post-lock Confirm / Dispute Tug-of-War */}
          {pred.isLocked && pred.status !== 'resolved' && pred.status !== 'declined' && (
            <section className="border-t border-dashed border-[var(--line)] pt-4 space-y-3">
              <h2 className="m-0 text-[16px] font-extrabold text-[var(--ink)]">
                Verdict court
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
                  <div className="text-[13.5px] text-[var(--brand-text)]">
                    Proposed by <strong>{pred.proposedByName}</strong>:{' '}
                    <strong>{pred.options[pred.proposedOptionIndex]}</strong>
                  </div>

                  <div className="space-y-1.5">
                    <div className="st-tug-track">
                      <div className="st-tug-confirm" style={{ width: `${confirmPct}%` }} />
                      <div className="st-tug-dispute" style={{ width: `${disputePct}%` }} />
                    </div>
                    <div className="flex justify-between text-[12px] font-extrabold st-num">
                      <span className="text-[var(--win-fg)]">{pred.confirmCount} confirm</span>
                      <span className="text-[var(--dispute-fg)]">{pred.disputeCount} dispute</span>
                    </div>
                  </div>

                  <input
                    type="text"
                    className="st-input"
                    placeholder="Short note (optional)"
                    value={disputeNote}
                    onChange={(e) => setDisputeNote(e.target.value)}
                    maxLength={200}
                  />

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={() => castVote('confirm')} className="st-btn st-btn-win px-3">
                      <ThumbsUp size={15} className="shrink-0" aria-hidden="true" />
                      <span>Confirm</span>
                    </button>
                    <button type="button" disabled={busy} onClick={() => castVote('dispute')} className="st-btn st-btn-danger px-3">
                      <ThumbsDown size={15} className="shrink-0" aria-hidden="true" />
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
              className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 text-[13px] font-bold text-[var(--muted)] bg-transparent border-0 cursor-pointer hover:text-[var(--ink)]"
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
        </div>
      </article>
    </div>
  );
}
