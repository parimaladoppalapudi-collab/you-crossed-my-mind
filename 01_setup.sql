-- =====================================================================
--  You Crossed My Mind: database setup
--  Paste this WHOLE file into Supabase > SQL Editor, then click "Run".
--  It is safe to run more than once. It never deletes your entries.
-- =====================================================================

-- A hidden area that the website cannot read directly
create schema if not exists private;

-- Who is allowed to add entries (only you)
create table if not exists private.owners (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- One row per click. The counters are simply "how many rows are there".
create table if not exists public.entries (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('remember', 'miss')),
  created_at timestamptz not null default now()   -- set by the server
);

-- Optional note for a click. Kept separately so a note can be private.
create table if not exists public.entry_notes (
  entry_id   uuid primary key references public.entries (id) on delete cascade,
  note       text not null check (char_length(note) between 1 and 300),
  is_private boolean not null default false
);

create index if not exists entries_newest_first on public.entries (created_at desc);

-- "Is the person who is signed in right now the owner?"
create or replace function private.is_owner()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.owners where user_id = (select auth.uid()));
$$;

-- The same question, in a form the website can ask
create or replace function public.am_i_owner()
returns boolean
language sql stable security invoker set search_path = ''
as $$ select private.is_owner(); $$;

-- Saves a click and its note together (both are saved, or neither)
create or replace function public.add_entry(
  p_kind text,
  p_note text default null,
  p_private boolean default false
)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  new_id uuid;
begin
  insert into public.entries (kind) values (p_kind) returning id into new_id;

  if nullif(btrim(p_note), '') is not null then
    insert into public.entry_notes (entry_id, note, is_private)
    values (new_id, btrim(p_note), coalesce(p_private, false));
  end if;

  return new_id;
end;
$$;

-- ---------------- SECURITY ----------------

alter table private.owners     enable row level security;
alter table public.entries     enable row level security;
alter table public.entry_notes enable row level security;

-- Start from zero, then allow only what is needed
revoke all on public.entries, public.entry_notes from anon, authenticated;
revoke all on private.owners from anon, authenticated;

grant usage on schema private to anon, authenticated;
grant select on public.entries, public.entry_notes to anon, authenticated;
grant insert (kind) on public.entries to authenticated;
grant insert (entry_id, note, is_private) on public.entry_notes to authenticated;
grant delete on public.entries to authenticated;

revoke all on function private.is_owner() from public;
revoke all on function public.am_i_owner() from public;
revoke all on function public.add_entry(text, text, boolean) from public, anon;
grant execute on function private.is_owner() to anon, authenticated;
grant execute on function public.am_i_owner() to anon, authenticated;
grant execute on function public.add_entry(text, text, boolean) to authenticated;

-- Row Level Security rules
drop policy if exists "Anyone can view entries" on public.entries;
create policy "Anyone can view entries" on public.entries
  for select to anon, authenticated using (true);

drop policy if exists "Only owner can add entries" on public.entries;
create policy "Only owner can add entries" on public.entries
  for insert to authenticated with check ((select private.is_owner()));

drop policy if exists "Only owner can delete entries" on public.entries;
create policy "Only owner can delete entries" on public.entries
  for delete to authenticated using ((select private.is_owner()));

drop policy if exists "Public notes for all, private for owner" on public.entry_notes;
create policy "Public notes for all, private for owner" on public.entry_notes
  for select to anon, authenticated
  using (not is_private or (select private.is_owner()));

drop policy if exists "Only owner can add notes" on public.entry_notes;
create policy "Only owner can add notes" on public.entry_notes
  for insert to authenticated with check ((select private.is_owner()));

-- ---------------- LIVE UPDATES ----------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'entries'
  ) then
    alter publication supabase_realtime add table public.entries;
  end if;
end;
$$;
