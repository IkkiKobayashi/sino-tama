'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ChevronDown, Eye, Lock, Plus, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import type { AiPromptIdea, LeagueMember } from '@/lib/types';
import { MemberAvatar } from './AvatarChip';

function makeDefaultLockIso(hoursFromNow: number): string {
  const dt = new Date(Date.now() + hoursFromNow * 3600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function NewPredictionClient({
  members,
  initialSubjectMemberId = '',
}: {
  members: LeagueMember[];
  initialSubjectMemberId?: string;
}) {
  const router = useRouter();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['Oo', 'Hindi']);
  const [lockLocal, setLockLocal] = useState(() => makeDefaultLockIso(6));
  const [subjectMemberId, setSubjectMemberId] = useState(initialSubjectMemberId);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiAssisted, setAiAssisted] = useState(false);
  const [occasion, setOccasion] = useState('');
  const [suggesting, setSuggesting] = useState(false);
  const [suggestions, setSuggestions] = useState<AiPromptIdea[]>([]);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [ideasOpen, setIdeasOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const taggedMember = members.find((m) => m.id === subjectMemberId) ?? null;

  async function requestLightPrompts() {
    setIdeasOpen(true);
    setSuggesting(true);
    setAiNote(null);
    try {
      const res = await fetch('/api/ai/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ occasion }),
      });
      const data = await res.json();
      if (!res.ok) setAiNote(data.error ?? 'Could not fetch prompt ideas.');
      else {
        setSuggestions(data.prompts ?? []);
        setAiNote(data.note ?? null);
      }
    } catch {
      setAiNote('Offline — write your own light prompt below.');
    } finally {
      setSuggesting(false);
    }
  }

  function applySuggestion(idea: AiPromptIdea) {
    setQuestion(idea.question);
    setOptions(idea.options.slice(0, 4));
    setAiAssisted(true);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleaned = options.map((o) => o.trim()).filter(Boolean);
    if (cleaned.length < 2) {
      setError('Add at least 2 options.');
      return;
    }

    setSubmitting(true);
    try {
      const lockIso = new Date(lockLocal).toISOString();
      const res = await fetch('/api/predictions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: question.trim(),
          options: cleaned,
          lockAt: lockIso,
          subjectMemberId: subjectMemberId || null,
          aiAssisted,
        }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? 'Could not create prediction.');
      else {
        router.push(`/predictions/${data.prediction.id}`);
        router.refresh();
      }
    } catch {
      setError('Network error. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const previewCard = (
    <div className="st-spotlight">
      <div className="st-spotlight-head flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#F6C445] text-[#1C1404] px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-[0.05em]">
          <Lock size={11} aria-hidden="true" />
          Sealed slip
        </span>
        {taggedMember && (
          <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#F3F6FA]">
            <MemberAvatar name={taggedMember.displayName} size={22} />
            {taggedMember.displayName}
          </span>
        )}
      </div>
      <div className="p-4 space-y-3">
        <div className="st-display text-[17px] font-extrabold leading-snug text-[var(--ink)]">
          {question.trim() || 'Your barkada question shows up here...'}
        </div>
        <div className="space-y-1.5">
          {options.map((opt, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2 text-[13px] font-bold text-[var(--ink-2)]"
            >
              {opt.trim() || `Option ${idx + 1}`}
            </div>
          ))}
        </div>
        <hr className="st-ticket-divider" />
        <div className="flex items-center justify-between text-[11px] font-bold text-[var(--muted)]">
          <span>Locks {lockLocal.replace('T', ' · ')}</span>
          <span>No money</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
    <div className="space-y-3 sm:space-y-4 st-rise">
      <div>
        <h1 className="m-0 text-[22px] sm:text-[28px] font-extrabold tracking-[-0.025em] text-[var(--ink)]">
          New prediction slip
        </h1>
        <p className="m-0 mt-0.5 text-[13px] sm:text-[14px] text-[var(--muted)]">
          Picks stay sealed until lock. Points only, zero money.
        </p>
      </div>

      <div className="st-feed-grid">
        {/* Left: compact collapsible AI ideas + form FIRST on mobile */}
        <div className="space-y-3.5">
          <section className="st-card p-3 sm:p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={ideasOpen}
                onClick={() => setIdeasOpen((v) => !v)}
                className="flex items-center gap-1.5 min-h-[44px] text-[14.5px] font-extrabold text-[var(--ink)] bg-transparent border-0 p-0 cursor-pointer text-left min-w-0"
              >
                <Sparkles size={16} className="text-[var(--brand-text)] shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">Prompt ideas</span>
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  className={ideasOpen ? 'rotate-180 transition-transform shrink-0 text-[var(--muted)]' : 'transition-transform shrink-0 text-[var(--muted)]'}
                />
              </button>
              <button
                type="button"
                disabled={suggesting}
                onClick={requestLightPrompts}
                className="st-btn st-btn-secondary px-3 text-[12.5px] shrink-0"
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>{suggesting ? 'Thinking...' : 'Suggest'}</span>
              </button>
            </div>

            {ideasOpen && (
              <div className="space-y-2.5 pt-1">
                <input
                  className="st-input"
                  placeholder="e.g. merienda, rain, game night"
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                  maxLength={300}
                />
                {aiNote && <p className="m-0 text-[12.5px] text-[var(--muted)]">{aiNote}</p>}
                {suggestions.length > 0 && (
                  <div className="grid grid-cols-1 gap-2">
                    {suggestions.map((idea, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => applySuggestion(idea)}
                        className="rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] px-3.5 py-2.5 text-left cursor-pointer hover:border-[var(--brand)]"
                      >
                        <div className="text-[13.5px] font-extrabold text-[var(--ink)]">{idea.question}</div>
                        <div className="text-[12px] text-[var(--muted)] mt-0.5">
                          {idea.options.join(' · ')} — tap to load into slip
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          <form onSubmit={handleSubmit} className="st-card p-4 sm:p-5 space-y-4">
            <div>
              <label htmlFor="pred-q" className="st-label">Question</label>
              <input
                id="pred-q"
                className="st-input"
                placeholder="e.g. Sino unang mag-o-order?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                required
                maxLength={180}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="st-label m-0">Choices (2–4)</span>
                {options.length < 4 && (
                  <button type="button" onClick={() => setOptions((prev) => [...prev, ''])} className="st-btn st-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 text-[12.5px]">
                    <Plus size={14} aria-hidden="true" />
                    <span>Add option</span>
                  </button>
                )}
              </div>
              {options.map((opt, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    className="st-input"
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChange={(e) => setOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))}
                    required
                    maxLength={60}
                  />
                  {options.length > 2 && (
                    <button type="button" aria-label="Remove option" onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))} className="st-btn st-btn-secondary px-3 shrink-0">
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <span className="st-label m-0">About a member? (optional)</span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Tag a barkada member">
                <button
                  type="button"
                  aria-pressed={subjectMemberId === ''}
                  onClick={() => setSubjectMemberId('')}
                  className="st-touch-chip inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-bold cursor-pointer transition-colors"
                  style={
                    subjectMemberId === ''
                      ? { background: 'var(--brand)', color: 'var(--brand-ink)', borderColor: 'var(--brand)' }
                      : { background: 'var(--surface-soft)', color: 'var(--ink-2)', borderColor: 'var(--line)' }
                  }
                >
                  General
                </button>
                {members.map((m) => {
                  const selected = subjectMemberId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSubjectMemberId(m.id)}
                      className="st-touch-chip inline-flex items-center gap-1.5 rounded-full border pl-1.5 pr-3 py-1 text-[12.5px] font-bold cursor-pointer transition-colors"
                      style={
                        selected
                          ? { background: 'var(--brand)', color: 'var(--brand-ink)', borderColor: 'var(--brand)' }
                          : { background: 'var(--surface-soft)', color: 'var(--ink-2)', borderColor: 'var(--line)' }
                      }
                    >
                      <MemberAvatar name={m.displayName} size={24} />
                      <span>{m.displayName}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="pred-lock" className="st-label">Lock deadline</label>
              <input id="pred-lock" type="datetime-local" className="st-input" value={lockLocal} onChange={(e) => setLockLocal(e.target.value)} required />
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { label: '+2 hours', h: 2 },
                { label: '+6 hours', h: 6 },
                { label: 'Tomorrow', h: 24 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setLockLocal(makeDefaultLockIso(preset.h))}
                  className="st-touch-chip px-3.5 rounded-full border border-[var(--line)] bg-[var(--surface-soft)] text-[12.5px] font-bold cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {error && (
              <div role="alert" className="rounded-xl border border-[var(--dispute-line)] bg-[var(--dispute-bg)] px-3.5 py-2.5 text-[13px] font-bold text-[var(--dispute-fg)]">
                {error}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="st-mobile-only-rail">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="st-btn st-btn-secondary w-full"
                >
                  <Eye size={16} aria-hidden="true" />
                  <span>Preview slip</span>
                </button>
              </div>
              <button type="submit" disabled={submitting} className="st-btn st-btn-brand w-full sm:w-auto">
                {submitting ? 'Creating...' : 'Post prediction (picks hidden)'}
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-[var(--brand-line)] bg-[var(--brand-soft)] px-3.5 py-2.5 text-[12px] text-[var(--brand-text)] flex items-start gap-2">
            <ShieldCheck size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong className="text-[#F3F6FA]">Friendly rules:</strong> Nothing about bodies, health, finances/money, or relationships. Tagged friends can decline or delete anytime.
            </span>
          </div>
        </div>

        {/* Right: WagerLab Live Ticket Preview (desktop sticky) */}
        <aside className="st-rail-sticky st-desktop-rail-only space-y-2.5" aria-label="Live slip preview">
          <div className="text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-[var(--muted)] px-1">
            Live slip preview
          </div>
          {previewCard}
        </aside>
      </div>
    </div>

      {/* Mobile Preview Slip Sheet (outside .st-rise so position:fixed anchors to viewport) */}
      {previewOpen && (
        <div
          className="st-sheet-backdrop"
          onClick={() => setPreviewOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Live slip preview"
        >
          <div className="st-sheet-panel space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto h-1 w-10 rounded-full bg-[var(--line)]" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 text-[18px] font-extrabold text-[var(--ink)]">Live slip preview</h2>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="st-btn st-btn-secondary px-3 min-h-[44px]"
              >
                <X size={16} aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>
            {previewCard}
          </div>
        </div>
      )}
    </>
  );
}
