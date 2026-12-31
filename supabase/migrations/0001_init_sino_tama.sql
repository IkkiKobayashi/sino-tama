-- Sino Tama? — Supabase Postgres schema & Row-Level Security (RLS)
-- Points only, no money. Picks stay hidden from other members until lock_at passes.

create extension if not exists pgcrypto;

-- 1. Private barkada leagues
create table if not exists public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  invite_code text not null unique check (char_length(invite_code) between 4 and 20),
  created_by uuid references auth.users(id) on delete set null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.leagues enable row level security;

-- 2. League membership (minimal display name only, no phone/address)
create table if not exists public.league_members (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  role text not null default 'member' check (role in ('host', 'member')),
  created_at timestamptz not null default now(),
  unique (league_id, user_id)
);

create index if not exists idx_league_members_league on public.league_members (league_id);
create index if not exists idx_league_members_user on public.league_members (user_id);

alter table public.league_members enable row level security;

create or replace function public.is_league_member(target_league_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.league_members
    where league_id = target_league_id
      and user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_league_member(uuid) from public;
grant execute on function public.is_league_member(uuid) to authenticated;

create policy "leagues_read_member"
  on public.leagues
  for select
  to authenticated
  using ((select public.is_league_member(id)));

create policy "leagues_create_auth"
  on public.leagues
  for insert
  to authenticated
  with check (created_by = (select auth.uid()));

create policy "league_members_read_peer"
  on public.league_members
  for select
  to authenticated
  using ((select public.is_league_member(league_id)));

create policy "league_members_insert_self"
  on public.league_members
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "league_members_delete_self"
  on public.league_members
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- 3. Predictions (with optional tagged subject member who may decline/delete)
create table if not exists public.predictions (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  created_by_member_id uuid not null references public.league_members(id) on delete cascade,
  subject_member_id uuid references public.league_members(id) on delete set null,
  question text not null check (char_length(question) between 6 and 200),
  options jsonb not null,
  lock_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'locked', 'pending_confirm', 'disputed', 'resolved', 'declined', 'hidden')),
  proposed_option_index integer,
  proposed_by_member_id uuid references public.league_members(id) on delete set null,
  resolved_option_index integer,
  ai_assisted boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_predictions_league_status
  on public.predictions (league_id, status, lock_at desc);
create index if not exists idx_predictions_subject
  on public.predictions (subject_member_id)
  where subject_member_id is not null;

alter table public.predictions enable row level security;

create policy "predictions_member_select"
  on public.predictions
  for select
  to authenticated
  using ((select public.is_league_member(league_id)) and status <> 'hidden');

create policy "predictions_member_insert"
  on public.predictions
  for insert
  to authenticated
  with check (
    (select public.is_league_member(league_id))
    and exists (
      select 1 from public.league_members m
      where m.id = created_by_member_id
        and m.user_id = (select auth.uid())
    )
  );

create policy "predictions_subject_or_host_update"
  on public.predictions
  for update
  to authenticated
  using (
    exists (
      select 1 from public.league_members m
      where m.league_id = predictions.league_id
        and m.user_id = (select auth.uid())
        and (m.id = predictions.subject_member_id or m.id = predictions.created_by_member_id or m.role = 'host')
    )
  )
  with check ((select public.is_league_member(league_id)));

create policy "predictions_subject_or_host_delete"
  on public.predictions
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.league_members m
      where m.league_id = predictions.league_id
        and m.user_id = (select auth.uid())
        and (m.id = predictions.subject_member_id or m.id = predictions.created_by_member_id or m.role = 'host')
    )
  );

-- 4. Picks — HIDDEN FROM OTHER MEMBERS UNTIL lock_at <= now()
create table if not exists public.picks (
  id uuid primary key default gen_random_uuid(),
  prediction_id uuid not null references public.predictions(id) on delete cascade,
  member_id uuid not null references public.league_members(id) on delete cascade,
  option_index integer not null check (option_index >= 0 and option_index <= 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (prediction_id, member_id)
);

create index if not exists idx_picks_prediction on public.picks (prediction_id);
create index if not exists idx_picks_member on public.picks (member_id);

alter table public.picks enable row level security;

create policy "picks_hidden_until_lock_select"
  on public.picks
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.predictions p
      join public.league_members m on m.league_id = p.league_id
      where p.id = picks.prediction_id
        and m.user_id = (select auth.uid())
        and (
          picks.member_id = m.id
          or p.lock_at <= now()
          or p.status in ('locked', 'pending_confirm', 'disputed', 'resolved')
        )
    )
  );

create policy "picks_owner_insert_before_lock"
  on public.picks
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.predictions p
      join public.league_members m on m.id = picks.member_id
      where p.id = picks.prediction_id
        and m.user_id = (select auth.uid())
        and p.status = 'open'
        and p.lock_at > now()
    )
  );

create policy "picks_owner_update_before_lock"
  on public.picks
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.predictions p
      join public.league_members m on m.id = picks.member_id
      where p.id = picks.prediction_id
        and m.user_id = (select auth.uid())
        and p.status = 'open'
        and p.lock_at > now()
    )
  )
  with check (
    exists (
      select 1
      from public.predictions p
      join public.league_members m on m.id = picks.member_id
      where p.id = picks.prediction_id
        and m.user_id = (select auth.uid())
        and p.status = 'open'
        and p.lock_at > now()
    )
  );

create policy "picks_owner_delete"
  on public.picks
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.league_members m
      where m.id = picks.member_id
        and m.user_id = (select auth.uid())
    )
  );

-- 5. Confirm / Dispute votes after lock
create table if not exists public.result_votes (
  id uuid primary key default gen_random_uuid(),
  prediction_id uuid not null references public.predictions(id) on delete cascade,
  member_id uuid not null references public.league_members(id) on delete cascade,
  vote text not null check (vote in ('confirm', 'dispute')),
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now(),
  unique (prediction_id, member_id)
);

create index if not exists idx_result_votes_prediction on public.result_votes (prediction_id);

alter table public.result_votes enable row level security;

create policy "result_votes_member_select"
  on public.result_votes
  for select
  to authenticated
  using (
    exists (
      select 1 from public.predictions p
      where p.id = result_votes.prediction_id
        and (select public.is_league_member(p.league_id))
    )
  );

create policy "result_votes_owner_upsert"
  on public.result_votes
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.league_members m
      where m.id = result_votes.member_id
        and m.user_id = (select auth.uid())
    )
  );

-- 6. Flags against inappropriate prompts
create table if not exists public.prompt_flags (
  id uuid primary key default gen_random_uuid(),
  prediction_id uuid not null references public.predictions(id) on delete cascade,
  member_id uuid not null references public.league_members(id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 240),
  created_at timestamptz not null default now()
);

create index if not exists idx_prompt_flags_prediction on public.prompt_flags (prediction_id);

alter table public.prompt_flags enable row level security;

create policy "prompt_flags_member_insert"
  on public.prompt_flags
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.league_members m
      where m.id = prompt_flags.member_id
        and m.user_id = (select auth.uid())
    )
  );

create policy "prompt_flags_host_read"
  on public.prompt_flags
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.predictions p
      join public.league_members m on m.league_id = p.league_id
      where p.id = prompt_flags.prediction_id
        and m.user_id = (select auth.uid())
        and m.role = 'host'
    )
  );

-- 7. Lightweight barkada reactions on prediction cards
create table if not exists public.prediction_reactions (
  id uuid primary key default gen_random_uuid(),
  prediction_id uuid not null references public.predictions(id) on delete cascade,
  member_id uuid not null references public.league_members(id) on delete cascade,
  reaction text not null check (reaction in ('sabi_ko_na', 'bold_call', 'sus')),
  created_at timestamptz not null default now(),
  unique (prediction_id, member_id, reaction)
);

create index if not exists idx_prediction_reactions_pred on public.prediction_reactions (prediction_id);

alter table public.prediction_reactions enable row level security;

create policy "reactions_member_select"
  on public.prediction_reactions
  for select
  to authenticated
  using (
    exists (
      select 1 from public.predictions p
      where p.id = prediction_reactions.prediction_id
        and (select public.is_league_member(p.league_id))
    )
  );

create policy "reactions_owner_insert"
  on public.prediction_reactions
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.league_members m
      where m.id = prediction_reactions.member_id
        and m.user_id = (select auth.uid())
    )
  );

create policy "reactions_owner_delete"
  on public.prediction_reactions
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.league_members m
      where m.id = prediction_reactions.member_id
        and m.user_id = (select auth.uid())
    )
  );
