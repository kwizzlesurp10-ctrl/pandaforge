-- 🐼 PandaForge schema: sessions, events (console/network/action/log), artifacts metadata.
-- Ownership model: every row belongs to one auth user (owner_id = auth.uid()).
-- The bridge writes with the service-role key (bypasses RLS) and stamps owner_id = PANDAFORGE_SUPABASE_OWNER_ID.
-- Dashboard users read their own rows through RLS (and Realtime, which also enforces RLS).

create table if not exists public.sessions (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references auth.users (id) on delete cascade,
  mode         text not null check (mode in ('launch', 'attach', 'extension', 'remote')),
  bridge_host  text,
  agent        text,
  meta         jsonb not null default '{}'::jsonb,
  started_at   timestamptz not null default now(),
  ended_at     timestamptz
);
comment on table public.sessions is 'One row per PandaForge bridge run.';

create table if not exists public.events (
  id          bigint generated always as identity primary key,
  session_id  uuid not null references public.sessions (id) on delete cascade,
  owner_id    uuid not null references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('console', 'network', 'action', 'log', 'status')),
  level       text,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
comment on table public.events is 'Console logs, network entries, executed actions and bridge logs (jsonb payloads).';

create table if not exists public.artifacts (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.sessions (id) on delete cascade,
  owner_id    uuid not null references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('screenshot', 'video', 'har', 'snapshot', 'markdown')),
  bucket      text not null default 'artifacts',
  path        text not null,
  mime        text,
  bytes       bigint,
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  unique (bucket, path)
);
comment on table public.artifacts is 'Metadata for files the bridge uploaded to Storage (bucket/path).';

create index if not exists sessions_owner_started_idx on public.sessions (owner_id, started_at desc);
create index if not exists events_owner_id_idx on public.events (owner_id, id desc);
create index if not exists events_session_idx on public.events (session_id, id desc);
create index if not exists artifacts_owner_created_idx on public.artifacts (owner_id, created_at desc);
create index if not exists artifacts_session_idx on public.artifacts (session_id);

-- ── privileges: nothing for anon; authenticated gets CRUD gated by RLS ──────────
revoke all on public.sessions, public.events, public.artifacts from anon;
grant select, insert, update, delete on public.sessions, public.artifacts to authenticated;
grant select, insert, delete on public.events to authenticated;
grant all on public.sessions, public.events, public.artifacts to service_role;

-- ── row level security ───────────────────────────────────────────────────────
alter table public.sessions  enable row level security;
alter table public.events    enable row level security;
alter table public.artifacts enable row level security;

-- sessions
create policy "sessions: owner can read"   on public.sessions for select to authenticated using ((select auth.uid()) = owner_id);
create policy "sessions: owner can insert" on public.sessions for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "sessions: owner can update" on public.sessions for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "sessions: owner can delete" on public.sessions for delete to authenticated using ((select auth.uid()) = owner_id);

-- events (append-only for users: no update policy)
create policy "events: owner can read"   on public.events for select to authenticated using ((select auth.uid()) = owner_id);
create policy "events: owner can insert" on public.events for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "events: owner can delete" on public.events for delete to authenticated using ((select auth.uid()) = owner_id);

-- artifacts
create policy "artifacts: owner can read"   on public.artifacts for select to authenticated using ((select auth.uid()) = owner_id);
create policy "artifacts: owner can insert" on public.artifacts for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "artifacts: owner can update" on public.artifacts for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "artifacts: owner can delete" on public.artifacts for delete to authenticated using ((select auth.uid()) = owner_id);

-- ── realtime: stream new events to the dashboard (RLS applies to subscribers) ──
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'events'
  ) then
    alter publication supabase_realtime add table public.events;
  end if;
end $$;
