'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Check, ChevronDown, PlusCircle, Sparkles, Trophy, Users } from 'lucide-react';
import type { LeagueMember } from '@/lib/types';
import { PwaBanner } from './PwaBanner';

interface AppShellProps {
  dataMode: 'demo' | 'supabase';
  leagueName: string;
  members: LeagueMember[];
  currentMemberId: string;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: '/', label: 'Feed', icon: Sparkles },
  { href: '/new', label: 'New', icon: PlusCircle },
  { href: '/leaderboard', label: 'Scores', icon: Trophy },
  { href: '/league', label: 'Barkada', icon: Users },
] as const;

function EnvelopeMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="3" y="7" width="30" height="22" rx="6" fill="#1E2836" stroke="#3FE0A8" strokeWidth="1.5" />
      <path d="M4.5 10L18 20L31.5 10" stroke="#16C488" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="18" cy="20" r="5" fill="#E89B1C" />
      <path d="M18 17.2L18.8 19.1L20.8 19.3L19.3 20.6L19.8 22.6L18 21.5L16.2 22.6L16.7 20.6L15.2 19.3L17.2 19.1L18 17.2Z" fill="#1C1404" />
    </svg>
  );
}

export function AppShell({
  dataMode,
  leagueName,
  members,
  currentMemberId,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [switching, setSwitching] = useState(false);
  const [demoInfoOpen, setDemoInfoOpen] = useState(false);
  const [memberMenuOpen, setMemberMenuOpen] = useState(false);
  const currentMember = members.find((m) => m.id === currentMemberId) ?? members[0] ?? null;

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/' || pathname.startsWith('/predictions/');
    return pathname.startsWith(href);
  };

  async function handleSwitchMember(nextId: string) {
    setSwitching(true);
    try {
      await fetch('/api/session/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: nextId }),
      });
      router.refresh();
    } finally {
      setSwitching(false);
    }
  }

  return (
    <>
      {/* Desktop rail */}
      <aside className="st-rail" aria-label="Main navigation">
        <Link href="/" className="flex items-center gap-3 px-1 pb-4 mb-4 border-b border-white/15 no-underline">
          <EnvelopeMark size={34} />
          <div className="min-w-0">
            <div className="st-display text-[19px] font-extrabold text-white leading-tight whitespace-nowrap">
              Sino Tama?
            </div>
            <div className="text-[12px] text-[var(--rail-muted)] truncate mt-0.5">
              {leagueName}
            </div>
          </div>
        </Link>

        <nav className="flex flex-col gap-1.5" aria-label="Primary links">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="st-rail-link"
                aria-current={isActive(item.href) ? 'page' : undefined}
              >
                <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-2.5 pt-4">
          {dataMode === 'demo' && members.length > 0 && (
            <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
              <label htmlFor="rail-member-switch" className="block text-[11px] font-bold uppercase tracking-[0.07em] text-[var(--rail-muted)] mb-1.5">
                Demo member view
              </label>
              <select
                id="rail-member-switch"
                value={currentMemberId}
                disabled={switching}
                onChange={(e) => handleSwitchMember(e.target.value)}
                className="st-member-select w-full min-h-[38px] rounded-lg px-2.5 text-[13.5px] font-bold"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName}{m.role === 'host' ? ' (Host)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="rounded-2xl bg-black/30 border border-[var(--line-soft)] px-3 py-2.5 text-[12px] text-[var(--rail-fg)]">
            <strong className="block text-white">Points only · No money</strong>
            <span className="text-[var(--rail-muted)]">
              Picks stay sealed until lock. Tagged friends can decline anytime.
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile slim header */}
      <header className="st-mobile-header">
        <Link href="/" className="flex items-center gap-2 no-underline min-w-0">
          <EnvelopeMark size={28} />
          <div className="min-w-0 leading-tight">
            <div className="st-display text-[15.5px] font-extrabold text-white truncate">
              Sino Tama?
            </div>
            <div className="text-[10.5px] text-[var(--rail-muted)] truncate">
              Points only · No money
            </div>
          </div>
        </Link>
        {dataMode === 'demo' && members.length > 0 && (
          <div className="relative shrink-0">
            <button
              type="button"
              aria-label="Switch demo member"
              aria-haspopup="menu"
              aria-expanded={memberMenuOpen}
              disabled={switching}
              onClick={() => setMemberMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 h-[44px] rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] px-3 text-[13px] font-bold text-[var(--ink)] cursor-pointer whitespace-nowrap"
            >
              <span>{currentMember?.displayName ?? 'Member'}{currentMember?.role === 'host' ? ' (Host)' : ''}</span>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={memberMenuOpen ? 'rotate-180 transition-transform text-[var(--muted)]' : 'transition-transform text-[var(--muted)]'}
              />
            </button>
            {memberMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  aria-hidden="true"
                  onClick={() => setMemberMenuOpen(false)}
                />
                <div
                  role="menu"
                  aria-label="Demo member view"
                  className="absolute right-0 top-[50px] z-50 w-[184px] rounded-2xl border border-[var(--line)] bg-[#171F2A] p-1.5 shadow-xl"
                >
                  {members.map((m) => {
                    const selected = m.id === currentMemberId;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMemberMenuOpen(false);
                          if (!selected) handleSwitchMember(m.id);
                        }}
                        className="w-full min-h-[44px] rounded-xl px-3 flex items-center justify-between gap-2 text-[13px] font-bold border-0 cursor-pointer text-left"
                        style={
                          selected
                            ? { background: 'var(--brand-soft)', color: 'var(--brand-text)' }
                            : { background: 'transparent', color: 'var(--ink)' }
                        }
                      >
                        <span className="truncate">
                          {m.displayName}{m.role === 'host' ? ' (Host)' : ''}
                        </span>
                        {selected && <Check size={14} aria-hidden="true" className="shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </header>

      <main className="st-main">
        <div className="st-container">
          <PwaBanner />
          {dataMode === 'demo' && (
            <div
              role="note"
              className="mb-2.5 sm:mb-3 rounded-xl border border-[var(--brand-line)] bg-[var(--brand-soft)] px-3 py-1.5 sm:px-3.5 sm:py-2 text-[12px] sm:text-[13px] text-[var(--brand-text)] flex flex-wrap items-center justify-between gap-2"
            >
              <span className="min-w-0 leading-snug">
                <strong className="text-[#F3F6FA]">Demo:</strong>{' '}
                <span>{leagueName}</span>
                <span className="st-demo-detail" data-open={demoInfoOpen ? 'true' : 'false'}>
                  {' '}— switch members to test hidden picks &amp; decline rights.
                </span>
              </span>
              <button
                type="button"
                aria-expanded={demoInfoOpen}
                onClick={() => setDemoInfoOpen((v) => !v)}
                className="sm:hidden inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-[#F3F6FA] border-0 cursor-pointer shrink-0"
              >
                <span>{demoInfoOpen ? 'Less' : 'Info'}</span>
                <ChevronDown
                  size={13}
                  aria-hidden="true"
                  className={demoInfoOpen ? 'rotate-180 transition-transform' : 'transition-transform'}
                />
              </button>
            </div>
          )}

          {children}

          <footer className="mt-8 border-t border-[var(--line)] pt-4 text-[12px] text-[var(--muted)] flex flex-wrap items-center justify-between gap-2">
            <span><strong className="text-[var(--ink-2)]">Points only · No money.</strong> Just barkada bragging rights.</span>
            <span>No predictions about bodies, health, finances, or relationships.</span>
          </footer>
        </div>
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="st-mobile-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? 'page' : undefined}>
              <Icon size={19} strokeWidth={2.2} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
