# Sino Tama?

A private, **points-only (no money)** barkada friendship prediction league built for Albay / Filipino friend groups.

> **Local-only repository:** Committed locally with zero git remotes and not pushed or deployed online.

## Problem
Barkada predictions in group chats get lost, people copy each other's picks before the deadline, and arguments break out over what actually happened. **Sino Tama?** seals everyone's pick until lock, reveals them together, lets members confirm or dispute outcomes, tracks points & streaks, and protects friends with an instant Decline/Delete consent right.

## Running Locally (Port 3005)
```bash
npm install
npm run dev
```
Open `http://localhost:3005`.

Other commands:
```bash
npm run typecheck
npm run lint
npm test
npm run build
```

### Demo Mode (Default When Keys Are Missing)
- Seeded with **`Ligao Saturday Merienda`** (invite code `LIGAO-2026`, 5 demo members: `JM` host, `Bea`, `Jomar`, `Kyla`, `Paolo`) stored in `.demo-data/store.json` (git-ignored, mutex + Windows-safe writes).
- Use the **Demo member view** switcher in the left rail (or mobile header) to test:
  - Hidden picks isolation (JM & Bea locked picks on `demo-pred-1` stay invisible to Kyla/Paolo until lock)
  - Subject consent (`Jomar` sees **Decline / Delete** on `demo-pred-1`; unrelated members get HTTP `403`)
  - Outcome **Confirm / Dispute** voting with tug-of-war bar on `demo-pred-3`
  - **Shareable Result Card** (`1080×1080` PNG + visual graphic preview + copy text) on resolved `demo-pred-4` and `/leaderboard`
  - WagerLab-inspired UX: quick-challenge barkada avatar strip, Closing Next spotlight slip with live countdown, sticky right pick-slip rail, Tap-to-Flip ballot reveal cards, Top-3 podium hero, rate-limited lightweight reactions, and the Private Barkada Pass & roster on `/league`

## Connecting Supabase & Gemini API
Copy `.env.example` to `.env` (never commit `.env`):
1. Run `supabase/migrations/0001_init_sino_tama.sql` in your Supabase project SQL Editor (enables RLS on all 7 tables, including `prediction_reactions` and the `picks_hidden_until_lock_select` policy that blocks reading peers' picks until `lock_at <= now()`).
2. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATA_MODE=supabase`, and a strong `SESSION_SECRET`.
3. Add server-only `GEMINI_API_KEY` (`GEMINI_MODEL=gemini-3-flash-preview`). Never prefix with `NEXT_PUBLIC_`.

## Rules, AI Safety & Privacy
- **Points only · No money:** `+10` pts per correct resolved call, `+5` bonus every 3-in-a-row streak (`0` on declined/disputed calls).
- **Topic safety blocklist (`src/lib/safety.ts`):** Blocks **bodies/appearance, health/illness, finances/money/gambling, and romantic relationships** across both manual submissions and AI-suggested drafts (including Tagalog prefix/infix variants like `tataba`, `magkakalagnat`, `maghihiwalay`, `utang`).
- **Server-only Gemini AI (`src/lib/aiPrompts.ts`):** Uses `gemini-3-flash-preview`, fences user occasion text inside `<UNTRUSTED_OCCASION_DATA>`, validates JSON with Zod, post-filters every draft through `validateSafePrompt()`, and falls back cleanly to local safe prompts when no key is set or Gemini fails.
- **Privacy:** Only a display nickname is stored — no phone numbers, emails, or real IDs. Includes a one-click Data Privacy Act **"Leave league & delete my picks"** control on `/league` that erases picks, votes, reactions, flags, and membership.
- **Known limits:** Live Gemini calls and live Supabase RLS execution were not exercised here because no keys/Docker are configured; rate limiting (`src/lib/rateLimit.ts`) is in-memory and resets on restart; Demo Mode uses `.demo-data/store.json`.
