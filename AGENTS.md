# Sino Tama? — App E Brief

- **Folder:** `sino-tama/`
- **Local port:** `3005`
- **Git rule:** Published to `https://github.com/IkkiKobayashi/sino-tama` per direct user request. Do not deploy online without explicit approval.

## Scope & Guardrails
- **Purpose:** Private barkada friendship prediction league for Albay / Filipino friend groups. **Points only · No money** (no currency, wagers, or gambling terminology anywhere).
- **Hidden picks until lock:** Picks stay strictly hidden from other members until `lock_at` passes (enforced server-side in API serialization AND in Supabase `picks` `SELECT` RLS policy).
- **Result confirmation & dispute vote:** After lock, a member proposes the outcome (`pending_confirm`). Members cast **Confirm** or **Dispute** votes. Conflicting votes flip the prediction to `disputed` (no points awarded until resolved by majority).
- **Points & streaks:** `+10` points per correct resolved call, `+5` bonus on every 3-in-a-row win streak (`0` on declined/disputed predictions).
- **Subject consent:** Any member tagged as the subject (`subject_member_id`) can **Decline** or **Delete** the prediction at any time, removing its picks and awarding zero points.
- **Safety blocklist & AI prompt rules:**
  - Server-only `@google/genai` using **`gemini-3-flash-preview`** (`GEMINI_MODEL` env override).
  - Wrap user occasion text in `<UNTRUSTED_OCCASION_DATA>...</UNTRUSTED_OCCASION_DATA>`.
  - Strict dual filter (AI prompt + deterministic blocklist on both AI drafts and manual submissions): **never allow predictions about bodies/appearance, health/illness, finances/money/debt, or romantic relationships**.
  - AI only drafts; a human reviews, edits, and posts. Deterministic local fallback (`mock-fallback`) when `GEMINI_API_KEY` is missing or Gemini fails.
- **Community safety & privacy:** Flagging/reporting, host moderation queue, sliding-window rate limits, minimal personal data, Data Privacy Act **"Leave league & delete my picks"** control.
- **Demo Mode:** Runs by default via `.demo-data/store.json` (mutex + Windows-safe writes) seeded with `"Ligao Saturday Merienda"` (`LIGAO-2026`, 5 demo members, instant Demo Member Switcher). Full Postgres + RLS migration lives at `supabase/migrations/0001_init_sino_tama.sql`.

## Design Direction (Friendly App Register)
- **Type:** `Bricolage Grotesque` (headings, scores, streaks) + `Quicksand` (weight 600 body, tabular numerals for points/streaks/deadlines).
- **Palette (Night-Game Charcoal & Electric Mint):** Canvas `#0F141B`, Surface `#171F2A`, Surface soft `#1E2836`, Rail `#121923`, Line `#2A3647`, Ink `#F3F6FA`, Muted `#93A4B8`, Identity **electric mint** `#16C488` (on-mint ink `#052319`, dark-surface mint text `#3FE0A8`), Sealed gold `#FCD34D` (`#2B210E`, bar `#E89B1C`), Winning green `#6EE7B7` (`#0E2B21`, bar `#16C488`), Dispute red `#FCA5A5` (`#31161A`, bar `#E54D4D`).
- **Mark:** Custom inline SVG sealed prediction envelope with wax-stamp star.
- **Layout (WagerLab-inspired):** Barkada quick-challenge avatar strip (`?about=<memberId>`), Closing Next spotlight slip with live countdown and `SEALED` stamp, sticky desktop right rail (`My pick slip`, `Top barkada` mini-podium, `Recent activity`), Tap-to-Flip ballot reveal cards post-lock, Confirm vs. Dispute tug-of-war bars, Top-3 podium hero on `/leaderboard`, visual graphic share-card preview, Live Slip Preview on `/new`, and Private Barkada Pass + member call-out roster on `/league`.
- **Mobile-first:** Slim `48px` mobile header, 1-line Demo bar with member switcher, Closing Next spotlight slip above the fold at `360x800`, 4-tab bottom bar (`Feed`, `New`, `Scores`, `Barkada`).
