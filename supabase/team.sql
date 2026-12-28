-- Pitside team database: companies, people, roles and plans.
-- Use a NEW Supabase project for each app. SQL Editor > New query > paste all of this > Run. Safe to run again.
-- The server decides who sees and changes what. Changing anything on a phone cannot get around these rules.

create extension if not exists pgcrypto;
create sequence if not exists public.pitside_seq;

-- Companies (one for our own app, one per paying customer in the subscription app)
create table if not exists public.pitside_orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  plan text not null default 'Standard',
  status text not null default 'active' check (status in ('trial','active','suspended','cancelled')),
  seats int not null default 5 check (seats between 1 and 1000),
  modules text[] not null default array['machines','jobs','manuals','safety','tools','planner','orders','stock','customers','quotes','field','admin'],
  paid_until date,
  grace_days int not null default 7 check (grace_days between 0 and 60),
  contact text, phone text, notes text,
  created_at timestamptz not null default now()
);

-- Us: the people who run the platform
create table if not exists public.pitside_platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text
);

create table if not exists public.pitside_members (
  org_id uuid not null references public.pitside_orgs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text, name text,
  role text not null check (role in ('owner','manager','technician','storeman','client')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index if not exists pitside_members_user on public.pitside_members (user_id);

create table if not exists public.pitside_invites (
  org_id uuid not null references public.pitside_orgs(id) on delete cascade,
  email text not null check (email = lower(email)),
  name text,
  role text not null check (role in ('owner','manager','technician','storeman','client')),
  created_at timestamptz not null default now(),
  primary key (org_id, email)
);

create table if not exists public.pitside_docs (
  org_id uuid not null references public.pitside_orgs(id) on delete cascade,
  col text not null check (col in ('machines','jobs','manuals','manualparts','safety','plan','field','orders','admin','customers','quotes','stock','tools')),
  id text not null check (length(id) <= 80),
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  seq bigint not null default 0,
  updated_by uuid,
  primary key (org_id, col, id)
);
create index if not exists pitside_docs_sync on public.pitside_docs (org_id, seq);

-- The server stamps every change, so a phone with a wrong clock cannot break syncing.
create or replace function public.pitside_stamp() returns trigger language plpgsql security definer set search_path = '' as $$
begin new.updated_at := clock_timestamp(); new.seq := nextval('public.pitside_seq'); new.updated_by := auth.uid(); return new; end $$;
drop trigger if exists pitside_stamp on public.pitside_docs;
create trigger pitside_stamp before insert or update on public.pitside_docs for each row execute function public.pitside_stamp();
revoke all on function public.pitside_stamp() from public;

-- ---------- rules ----------
create or replace function public.pitside_is_platform() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pitside_platform_admins where user_id = auth.uid()) $$;

create or replace function public.pitside_role(o uuid) returns text language sql stable security definer set search_path = '' as $$
  select m.role from public.pitside_members m where m.org_id = o and m.user_id = auth.uid() and m.active $$;

-- Which module each kind of record belongs to. Machines, jobs and manuals are in every plan.
create or replace function public.pitside_module(c text) returns text language sql immutable set search_path = '' as $$
  select case c when 'manualparts' then 'manuals' when 'plan' then 'planner' else c end $$;

-- Which records each role may use
create or replace function public.pitside_role_ok(r text, c text) returns boolean language sql immutable set search_path = '' as $$
  select case r
    when 'owner' then true
    when 'manager' then c <> 'admin'
    when 'technician' then c in ('machines','jobs','manuals','manualparts','safety','plan','tools')
    when 'storeman' then c in ('machines','jobs','manuals','manualparts','safety','plan','tools','orders','stock')
    else false end $$;

-- Can the signed-in person read (w = false) or change (w = true) this kind of record in this company?
create or replace function public.pitside_can(o uuid, c text, w boolean) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare r text; g public.pitside_orgs;
begin
  r := public.pitside_role(o); if r is null then return false; end if;
  select * into g from public.pitside_orgs where id = o; if not found or g.status = 'cancelled' then return false; end if;
  if c not in ('machines','jobs','manuals','manualparts') and not (public.pitside_module(c) = any(g.modules)) then return false; end if;
  if not public.pitside_role_ok(r, c) then return false; end if;
  if w then
    if g.status not in ('trial','active') then return false; end if;
    if g.paid_until is not null and g.paid_until + g.grace_days < current_date then return false; end if;
  end if;
  return true;
end $$;

-- ---------- row level security ----------
alter table public.pitside_orgs enable row level security;
alter table public.pitside_platform_admins enable row level security;
alter table public.pitside_members enable row level security;
alter table public.pitside_invites enable row level security;
alter table public.pitside_docs enable row level security;
revoke all on public.pitside_orgs, public.pitside_platform_admins, public.pitside_members, public.pitside_invites, public.pitside_docs from anon, authenticated;
grant select on public.pitside_orgs, public.pitside_members, public.pitside_invites, public.pitside_platform_admins to authenticated;
grant update (name, plan, status, seats, modules, paid_until, grace_days, contact, phone, notes) on public.pitside_orgs to authenticated;
grant select, insert, update on public.pitside_docs to authenticated;

drop policy if exists "see own companies" on public.pitside_orgs;
create policy "see own companies" on public.pitside_orgs for select to authenticated using (public.pitside_role(id) is not null or public.pitside_is_platform());
drop policy if exists "platform changes companies" on public.pitside_orgs;
create policy "platform changes companies" on public.pitside_orgs for update to authenticated using (public.pitside_is_platform()) with check (public.pitside_is_platform());

drop policy if exists "see self" on public.pitside_platform_admins;
create policy "see self" on public.pitside_platform_admins for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "see team" on public.pitside_members;
create policy "see team" on public.pitside_members for select to authenticated using (user_id = (select auth.uid()) or public.pitside_role(org_id) in ('owner','manager') or public.pitside_is_platform());
drop policy if exists "see invites" on public.pitside_invites;
create policy "see invites" on public.pitside_invites for select to authenticated using (public.pitside_role(org_id) = 'owner' or public.pitside_is_platform());

drop policy if exists "read records" on public.pitside_docs;
create policy "read records" on public.pitside_docs for select to authenticated using (public.pitside_can(org_id, col, false));
drop policy if exists "add records" on public.pitside_docs;
create policy "add records" on public.pitside_docs for insert to authenticated with check (public.pitside_can(org_id, col, true));
drop policy if exists "change records" on public.pitside_docs;
create policy "change records" on public.pitside_docs for update to authenticated using (public.pitside_can(org_id, col, true)) with check (public.pitside_can(org_id, col, true));

-- ---------- people ----------
create or replace function public.pitside_seats_used(o uuid) returns int language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.pitside_members where org_id = o and active and role <> 'client')::int
       + (select count(*) from public.pitside_invites where org_id = o and role <> 'client')::int $$;

-- Owner of a company (or us) adds a person. If they already have a login they join at once, otherwise when they sign up with that email.
create or replace function public.pitside_invite(o uuid, em text, nm text, r text) returns text language plpgsql security definer set search_path = '' as $$
declare me text := public.pitside_role(o); plat boolean := public.pitside_is_platform(); g public.pitside_orgs; u uuid;
begin
  em := lower(trim(em));
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter a valid email address.'; end if;
  if r not in ('owner','manager','technician','storeman','client') then raise exception 'Choose a role.'; end if;
  if not plat and me is distinct from 'owner' then raise exception 'Only the company owner can add people.'; end if;
  if r = 'owner' and not plat then raise exception 'Only the platform can add another owner.'; end if;
  select * into g from public.pitside_orgs where id = o; if not found then raise exception 'Company not found.'; end if;
  if not plat and g.status not in ('trial','active') then raise exception 'This subscription is not active.'; end if;
  select id into u from auth.users where lower(email) = em and email_confirmed_at is not null;
  if u is not null and exists (select 1 from public.pitside_members where org_id = o and user_id = u) then raise exception 'This person is already in the company.'; end if;
  if r <> 'client' and not exists (select 1 from public.pitside_invites where org_id = o and email = em) and public.pitside_seats_used(o) >= g.seats then
    raise exception 'All % user places on the plan are used. Ask us to add more.', g.seats; end if;
  if u is not null then
    insert into public.pitside_members (org_id, user_id, email, name, role) values (o, u, em, nullif(trim(nm),''), r);
    delete from public.pitside_invites where org_id = o and email = em; return 'added';
  end if;
  insert into public.pitside_invites (org_id, email, name, role) values (o, em, nullif(trim(nm),''), r)
    on conflict (org_id, email) do update set name = excluded.name, role = excluded.role;
  return 'invited';
end $$;

create or replace function public.pitside_invite_cancel(o uuid, em text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.pitside_is_platform() and public.pitside_role(o) is distinct from 'owner' then raise exception 'Only the company owner can do this.'; end if;
  delete from public.pitside_invites where org_id = o and email = lower(trim(em));
end $$;

-- Change a person's role, or switch them off and on
create or replace function public.pitside_member_set(o uuid, u uuid, r text, on_ boolean) returns void language plpgsql security definer set search_path = '' as $$
declare plat boolean := public.pitside_is_platform(); cur public.pitside_members; g public.pitside_orgs;
begin
  if not plat and public.pitside_role(o) is distinct from 'owner' then raise exception 'Only the company owner can change people.'; end if;
  select * into cur from public.pitside_members where org_id = o and user_id = u; if not found then raise exception 'Person not found.'; end if;
  if r not in ('owner','manager','technician','storeman','client') then raise exception 'Choose a role.'; end if;
  if not plat and (cur.role = 'owner' or r = 'owner') then raise exception 'Only the platform can change an owner.'; end if;
  if u = auth.uid() and not on_ then raise exception 'You cannot switch yourself off.'; end if;
  select * into g from public.pitside_orgs where id = o;
  if on_ and r <> 'client' and (not cur.active or cur.role = 'client') and public.pitside_seats_used(o) >= g.seats then
    raise exception 'All % user places on the plan are used. Ask us to add more.', g.seats; end if;
  update public.pitside_members set role = r, active = on_ where org_id = o and user_id = u;
end $$;

-- A person who signs in picks up the invitations sent to their confirmed email
create or replace function public.pitside_claim() returns int language plpgsql security definer set search_path = '' as $$
declare em text; n int := 0; i record;
begin
  select lower(email) into em from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if em is null then return 0; end if;
  for i in select * from public.pitside_invites where email = em loop
    insert into public.pitside_members (org_id, user_id, email, name, role) values (i.org_id, auth.uid(), em, i.name, i.role) on conflict do nothing;
    delete from public.pitside_invites where org_id = i.org_id and email = em; n := n + 1;
  end loop;
  return n;
end $$;

-- Everything the app needs to know about the signed-in person
create or replace function public.pitside_me() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'platform', public.pitside_is_platform(),
    'orgs', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'plan', g.plan, 'status', g.status, 'modules', g.modules, 'paid_until', g.paid_until, 'grace_days', g.grace_days, 'seats', g.seats,
      'role', m.role, 'name_me', m.name,
      'writable', g.status in ('trial','active') and (g.paid_until is null or g.paid_until + g.grace_days >= current_date)) order by g.name)
      from public.pitside_members m join public.pitside_orgs g on g.id = m.org_id where m.user_id = auth.uid() and m.active and g.status <> 'cancelled'), '[]'::jsonb)) $$;

-- Us: start a new customer company and invite its owner
create or replace function public.pitside_org_create(nm text, pl text, st int, mods text[], paid date, owner_email text, owner_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare o uuid;
begin
  if not public.pitside_is_platform() then raise exception 'Only the platform can create companies.'; end if;
  insert into public.pitside_orgs (name, plan, seats, modules, paid_until, status) values (trim(nm), coalesce(nullif(trim(pl),''),'Standard'), coalesce(st,5), coalesce(mods, array['machines','jobs','manuals','safety','tools']), paid, 'active') returning id into o;
  if coalesce(trim(owner_email),'') <> '' then perform public.pitside_invite(o, owner_email, owner_name, 'owner'); end if;
  return o;
end $$;

-- Us: the list of companies with their usage
create or replace function public.pitside_orgs_all() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.pitside_is_platform() then raise exception 'Not allowed.'; end if;
  return coalesce((select jsonb_agg(to_jsonb(g) || jsonb_build_object('used', public.pitside_seats_used(g.id),
    'owners', (select coalesce(jsonb_agg(coalesce(m.email, '')), '[]'::jsonb) from public.pitside_members m where m.org_id = g.id and m.role = 'owner'),
    'invited', (select coalesce(jsonb_agg(i.email), '[]'::jsonb) from public.pitside_invites i where i.org_id = g.id and i.role = 'owner'),
    'records', (select count(*) from public.pitside_docs d where d.org_id = g.id and not d.deleted),
    'last', (select max(d.updated_at) from public.pitside_docs d where d.org_id = g.id)) order by g.name) from public.pitside_orgs g), '[]'::jsonb);
end $$;

revoke all on function public.pitside_is_platform(), public.pitside_role(uuid), public.pitside_can(uuid,text,boolean), public.pitside_seats_used(uuid),
  public.pitside_invite(uuid,text,text,text), public.pitside_invite_cancel(uuid,text), public.pitside_member_set(uuid,uuid,text,boolean), public.pitside_claim(), public.pitside_me(),
  public.pitside_org_create(text,text,int,text[],date,text,text), public.pitside_orgs_all() from public, anon;
grant execute on function public.pitside_is_platform(), public.pitside_role(uuid), public.pitside_can(uuid,text,boolean), public.pitside_seats_used(uuid),
  public.pitside_invite(uuid,text,text,text), public.pitside_invite_cancel(uuid,text), public.pitside_member_set(uuid,uuid,text,boolean), public.pitside_claim(), public.pitside_me(),
  public.pitside_org_create(text,text,int,text[],date,text,text), public.pitside_orgs_all() to authenticated;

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

-- ONE-TIME SET-UP, after you have signed up in the app with your email and confirmed it.
-- Replace the email and run these two lines on their own:
-- insert into public.pitside_platform_admins (user_id, email) select id, email from auth.users where lower(email) = lower('you@example.com') on conflict do nothing;
-- select public.pitside_bootstrap('Your company name');
create or replace function public.pitside_bootstrap(nm text) returns uuid language plpgsql security definer set search_path = '' as $$
declare o uuid; u uuid; em text;
begin
  select user_id, email into u, em from public.pitside_platform_admins order by email limit 1;
  if u is null then raise exception 'Add yourself to pitside_platform_admins first.'; end if;
  select org_id into o from public.pitside_members where user_id = u and role = 'owner' limit 1;
  if o is not null then return o; end if;
  insert into public.pitside_orgs (name, plan, seats, status) values (nm, 'Own company', 100, 'active') returning id into o;
  insert into public.pitside_members (org_id, user_id, email, role) values (o, u, lower(em), 'owner');
  return o;
end $$;
revoke all on function public.pitside_bootstrap(text) from public, anon, authenticated;
