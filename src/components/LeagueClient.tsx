'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, Copy, Flag, Sparkles, Trash2, UserPlus, Users } from 'lucide-react';
import type { League, LeagueMember, PredictionPublicView, PromptFlag } from '@/lib/types';
import { MemberAvatar } from './AvatarChip';

export function LeagueClient({
  league,
  members,
  currentMember,
  flags,
  flaggedPredictions,
}: {
  league: League | null;
  members: LeagueMember[];
  currentMember: LeagueMember | null;
  flags: PromptFlag[];
  flaggedPredictions: PredictionPublicView[];
}) {
  const router = useRouter();
  const [inviteInput, setInviteInput] = useState('');
  const [nickname, setNickname] = useState('');
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  async function copyCode() {
    if (!league) return;
    try {
      await navigator.clipboard.writeText(league.inviteCode);
      setMsg({ text: `Copied invite code ${league.inviteCode}.`, ok: true });
    } catch {
      setMsg({ text: `Invite code: ${league.inviteCode}`, ok: true });
    }
  }

  async function joinLeague(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch('/api/league', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteCode: inviteInput, displayName: nickname }),
    });
    const data = await res.json();
    if (!res.ok) setMsg({ text: data.error ?? 'Could not join league.', ok: false });
    else {
      setMsg({ text: `Joined ${data.league.name} as ${data.member.displayName}!`, ok: true });
      setInviteInput('');
      setNickname('');
      router.refresh();
    }
  }

  async function leaveAndErase() {
    const res = await fetch('/api/league', { method: 'DELETE' });
    if (res.ok) {
      setConfirmLeave(false);
      setMsg({ text: 'Your picks, votes, reactions, and membership were deleted.', ok: true });
      router.refresh();
    }
  }

  async function moderate(id: string, action: 'hide' | 'restore' | 'remove') {
    const res = await fetch(`/api/league/moderation/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) setMsg({ text: data.error ?? 'Moderation failed.', ok: false });
    else {
      setMsg({ text: `Prompt ${action}d.`, ok: true });
      router.refresh();
    }
  }

  return (
    <div className="space-y-4 st-rise max-w-[780px]">
      <div>
        <h1 className="m-0 text-[22px] sm:text-[28px] font-extrabold tracking-[-0.025em] text-[var(--ink)]">
          {league?.name ?? 'Private barkada'}
        </h1>
        <p className="m-0 mt-0.5 text-[13px] sm:text-[14px] text-[var(--muted)]">
          Invite-only prediction circle · Minimal nickname only, no phone numbers.
        </p>
      </div>

      {msg && (
        <div
          role="status"
          className="rounded-xl border px-3.5 py-2.5 text-[13px] font-bold"
          style={
            msg.ok
              ? { background: 'var(--win-bg)', borderColor: 'var(--win-line)', color: 'var(--win-fg)' }
              : { background: 'var(--dispute-bg)', borderColor: 'var(--dispute-line)', color: 'var(--dispute-fg)' }
          }
        >
          {msg.text}
        </div>
      )}

      {league && (
        <section className="st-spotlight" aria-label="Private barkada pass">
          <div className="st-spotlight-head flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-extrabold">
              <Sparkles size={15} aria-hidden="true" />
              <span>Private barkada pass</span>
            </span>
            <span className="text-[12px] font-bold text-[#A7F3D0] st-num">
              {members.length} {members.length === 1 ? 'member' : 'members'} · Points only
            </span>
          </div>
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[12px] font-bold text-[var(--muted)]">Invite code</div>
                <div className="st-display st-num text-[26px] sm:text-[30px] font-extrabold text-[var(--brand-text)] tracking-wide leading-tight">
                  {league.inviteCode}
                </div>
              </div>
              <button type="button" onClick={copyCode} className="st-btn st-btn-brand shrink-0">
                <Copy size={16} aria-hidden="true" />
                <span>Copy code</span>
              </button>
            </div>
            <hr className="st-ticket-divider" />
            <p className="m-0 text-[12.5px] text-[var(--muted)]">
              Share this code only with your group chat. Picks stay sealed until lock, and zero money is involved.
            </p>
          </div>
        </section>
      )}

      <section className="st-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-[16px] font-extrabold text-[var(--ink)] flex items-center gap-2">
            <Users size={17} aria-hidden="true" />
            <span>Members ({members.length})</span>
          </h2>
          <span className="text-[12px] font-bold text-[var(--muted)]">
            Tap Call out to tag a friend
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {members.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2.5 min-w-0"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <MemberAvatar name={m.displayName} size={38} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-extrabold text-[14px] text-[var(--ink)] truncate">
                      {m.displayName}
                    </span>
                    {m.role === 'host' && (
                      <span className="st-badge st-badge-locked min-h-[20px] px-2 text-[11px] shrink-0">
                        Host
                      </span>
                    )}
                  </div>
                  <div className="text-[11.5px] text-[var(--muted)] truncate">
                    {m.id === currentMember?.id ? 'You' : 'Member'}
                  </div>
                </div>
              </div>
              <Link
                href={`/new?about=${encodeURIComponent(m.id)}`}
                className="st-btn st-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 text-[12.5px] shrink-0"
              >
                <span>Call out</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="st-card p-4 sm:p-5 space-y-3">
        <h2 className="m-0 text-[16px] font-extrabold text-[var(--ink)] flex items-center gap-2">
          <UserPlus size={17} aria-hidden="true" />
          <span>Join a barkada circle</span>
        </h2>
        <form onSubmit={joinLeague} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5">
          <input
            className="st-input"
            placeholder="Invite code (e.g. LIGAO-2026)"
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value)}
            required
          />
          <input
            className="st-input"
            placeholder="Your nickname"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            required
          />
          <button type="submit" className="st-btn st-btn-brand">
            Join
          </button>
        </form>
      </section>

      {currentMember?.role === 'host' && (
        <section className="st-card p-4 sm:p-5 space-y-3">
          <h2 className="m-0 text-[16px] font-extrabold text-[var(--ink)] flex items-center gap-2">
            <Flag size={17} aria-hidden="true" />
            <span>Host moderation ({flaggedPredictions.length})</span>
          </h2>
          {flaggedPredictions.length === 0 ? (
            <p className="m-0 text-[13px] text-[var(--muted)]">All clear — no flagged prompts right now.</p>
          ) : (
            flaggedPredictions.map((fp) => (
              <div key={fp.id} className="rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] p-3 space-y-2">
                <div className="font-bold text-[14px] text-[var(--ink)]">{fp.question}</div>
                <div className="text-[12px] text-[var(--dispute-fg)]">
                  {flags
                    .filter((f) => f.predictionId === fp.id)
                    .map((f) => `"${f.reason}"`)
                    .join(' · ') || fp.status}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => moderate(fp.id, 'hide')} className="st-btn st-btn-secondary min-h-[36px] text-[12.5px]">Hide</button>
                  <button type="button" onClick={() => moderate(fp.id, 'restore')} className="st-btn st-btn-secondary min-h-[36px] text-[12.5px]">Restore</button>
                  <button type="button" onClick={() => moderate(fp.id, 'remove')} className="st-btn st-btn-danger min-h-[36px] text-[12.5px]">Remove</button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Data Privacy Act delete control */}
      <section className="st-card-soft p-4 space-y-2.5">
        <div className="text-[13px] text-[var(--ink-2)]">
          <strong>Data Privacy Act control:</strong> Only a display nickname is stored for you. Leave this circle and erase every pick, vote, reaction, and flag you submitted at any time.
        </div>
        {!confirmLeave ? (
          <button type="button" onClick={() => setConfirmLeave(true)} className="st-btn st-btn-danger min-h-[40px] text-[13px]">
            <Trash2 size={15} aria-hidden="true" />
            <span>Leave league &amp; delete my picks</span>
          </button>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={leaveAndErase} className="st-btn st-btn-danger min-h-[40px] text-[13px]">
              Confirm erase &amp; leave
            </button>
            <button type="button" onClick={() => setConfirmLeave(false)} className="st-btn st-btn-secondary min-h-[40px] text-[13px]">
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
