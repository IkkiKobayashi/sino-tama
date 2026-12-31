'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type { LeagueMember } from '@/lib/types';

function makeDefaultLockIso(hoursFromNow: number): string {
  const dt = new Date(Date.now() + hoursFromNow * 3600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function NewPredictionClient({
  members,
}: {
  members: LeagueMember[];
}) {
  const router = useRouter();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['Oo', 'Hindi']);
  const [lockLocal, setLockLocal] = useState(() => makeDefaultLockIso(6));
  const [subjectMemberId, setSubjectMemberId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
          aiAssisted: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not create prediction.');
      } else {
        router.push(`/predictions/${data.prediction.id}`);
        router.refresh();
      }
    } catch {
      setError('Network error. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4 st-rise max-w-[680px]">
      <div>
        <h1 className="m-0 text-[22px] sm:text-[28px] font-extrabold tracking-[-0.025em] text-[var(--ink)]">
          New prediction
        </h1>
        <p className="m-0 mt-0.5 text-[13px] sm:text-[14px] text-[var(--muted)]">
          Picks stay sealed until your deadline. Points only — zero money.
        </p>
      </div>

      <div className="rounded-xl border border-[#DFC9D6] bg-[#F6ECF2] px-3.5 py-2.5 text-[12.5px] text-[#5B2042] flex items-start gap-2">
        <ShieldCheck size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>Friendly rules:</strong> Nothing about bodies, health, finances/money, or relationships. Tagged friends can decline or delete anytime.
        </span>
      </div>

      <form onSubmit={handleSubmit} className="st-card p-4 sm:p-5 space-y-4">
        <div>
          <label htmlFor="pred-q" className="st-label">Question</label>
          <input
            id="pred-q"
            className="st-input"
            placeholder="e.g. Sino unang mag-o-order ng kape mamaya?"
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
              <button
                type="button"
                onClick={() => setOptions((prev) => [...prev, ''])}
                className="st-btn st-btn-secondary min-h-[36px] px-3 text-[12.5px]"
              >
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
                onChange={(e) =>
                  setOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                }
                required
                maxLength={60}
              />
              {options.length > 2 && (
                <button
                  type="button"
                  aria-label="Remove option"
                  onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                  className="st-btn st-btn-secondary px-3 shrink-0"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="pred-lock" className="st-label">Lock deadline</label>
            <input
              id="pred-lock"
              type="datetime-local"
              className="st-input"
              value={lockLocal}
              onChange={(e) => setLockLocal(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="pred-subject" className="st-label">About a member? (optional)</label>
            <select
              id="pred-subject"
              className="st-select"
              value={subjectMemberId}
              onChange={(e) => setSubjectMemberId(e.target.value)}
            >
              <option value="">General barkada call</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { label: '+2 hours', h: 2 },
            { label: '+6 hours', h: 6 },
            { label: 'Tomorrow', h: 24 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setLockLocal(makeDefaultLockIso(preset.h))}
              className="min-h-[34px] px-3 rounded-full border border-[var(--line)] bg-[var(--surface-soft)] text-[12px] font-bold cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-[#F3B8B2] bg-[var(--dispute-bg)] px-3.5 py-2.5 text-[13px] font-bold text-[var(--dispute-fg)]">
            {error}
          </div>
        )}

        <button type="submit" disabled={submitting} className="st-btn st-btn-brand w-full sm:w-auto">
          {submitting ? 'Creating...' : 'Post prediction (picks hidden)'}
        </button>
      </form>
    </div>
  );
}
