-- Pitside database. Use a NEW Supabase project, not Mettrio's.
-- SQL Editor > New query > paste all of this > Run. Safe to run again.
create sequence if not exists public.pitside_seq;
create table if not exists public.pitside_docs (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  col text not null check (col in ('machines','jobs','manuals','manualparts','safety','plan','field','orders','admin','customers','quotes','stock','tools')),
  id text not null check (length(id) <= 80),
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  seq bigint not null default 0,
  primary key (user_id, col, id)
);
-- Keeps the allowed record types up to date when this file is run again.
alter table public.pitside_docs drop constraint if exists pitside_docs_col_check;
alter table public.pitside_docs add constraint pitside_docs_col_check check (col in ('machines','jobs','manuals','manualparts','safety','plan','field','orders','admin','customers','quotes','stock','tools'));
create index if not exists pitside_docs_sync on public.pitside_docs (user_id, seq);

-- The server stamps every change, so a phone with a wrong clock cannot break syncing.
create or replace function public.pitside_stamp() returns trigger language plpgsql security definer set search_path = '' as $$
begin new.updated_at := clock_timestamp(); new.seq := nextval('public.pitside_seq'); return new; end $$;
drop trigger if exists pitside_stamp on public.pitside_docs;
create trigger pitside_stamp before insert or update on public.pitside_docs for each row execute function public.pitside_stamp();
revoke all on function public.pitside_stamp() from public;

alter table public.pitside_docs enable row level security;
revoke all on public.pitside_docs from anon;
grant select, insert, update, delete on public.pitside_docs to authenticated;
drop policy if exists "own rows" on public.pitside_docs;
create policy "own rows" on public.pitside_docs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Daily limit for the optional assistant. Change 30 to allow more questions per person.
create table if not exists public.pitside_asks (user_id uuid references auth.users(id) on delete cascade, day date, n int not null default 0, primary key (user_id, day));
alter table public.pitside_asks enable row level security;
revoke all on public.pitside_asks from anon, authenticated;
create or replace function public.pitside_use_ask() returns boolean language plpgsql security definer set search_path = '' as $$
declare c int; begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  insert into public.pitside_asks as a (user_id, day, n) values (auth.uid(), current_date, 1)
    on conflict (user_id, day) do update set n = a.n + 1 returning n into c;
  return c <= 30; end $$;
revoke all on function public.pitside_use_ask() from public, anon;
grant execute on function public.pitside_use_ask() to authenticated;
