-- Pitside subscription edition: service requests and parts orders from customer companies to us, and their subscription payments.
-- Run after team.sql, in the subscription project only. Safe to run again.

alter table public.pitside_orgs add column if not exists price numeric(12,2) not null default 0 check (price >= 0);
grant update (price) on public.pitside_orgs to authenticated;

create table if not exists public.pitside_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.pitside_orgs(id) on delete cascade,
  no bigint generated always as identity,
  created_by uuid default auth.uid(),
  created_name text,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('Service call','Breakdown','Inspection','Parts order','Training','Other')),
  urgency text not null default 'Normal' check (urgency in ('Normal','Urgent','Machine down')),
  machine text, site text, contact text, phone text,
  wanted date,
  details text check (length(details) <= 4000),
  lines jsonb not null default '[]'::jsonb,
  status text not null default 'New' check (status in ('New','Quoted','Accepted','Booked','In progress','Done','Cancelled')),
  quote numeric(12,2), invoice numeric(12,2), paid boolean not null default false,
  our_notes text, booked_for date,
  updated_at timestamptz not null default now()
);
create index if not exists pitside_requests_org on public.pitside_requests (org_id, created_at desc);

create table if not exists public.pitside_payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.pitside_orgs(id) on delete cascade,
  paid_on date not null default current_date,
  amount numeric(12,2) not null check (amount > 0),
  months int not null default 1 check (months between 0 and 36),
  ref text, note text,
  created_at timestamptz not null default now()
);
create index if not exists pitside_payments_org on public.pitside_payments (org_id, paid_on desc);

alter table public.pitside_requests enable row level security;
alter table public.pitside_payments enable row level security;
revoke all on public.pitside_requests, public.pitside_payments from anon, authenticated;
grant select on public.pitside_requests, public.pitside_payments to authenticated;
grant insert (org_id, created_name, kind, urgency, machine, site, contact, phone, wanted, details, lines) on public.pitside_requests to authenticated;
grant update (status, quote, invoice, paid, our_notes, booked_for, updated_at) on public.pitside_requests to authenticated;

-- Customers see their own company's requests; we see all.
drop policy if exists "see requests" on public.pitside_requests;
create policy "see requests" on public.pitside_requests for select to authenticated using (public.pitside_role(org_id) is not null or public.pitside_is_platform());
-- Owners, managers and storemen of an active company can send requests.
drop policy if exists "send requests" on public.pitside_requests;
create policy "send requests" on public.pitside_requests for insert to authenticated with check (
  public.pitside_role(org_id) in ('owner','manager','storeman','technician')
  and exists (select 1 from public.pitside_orgs g where g.id = org_id and g.status in ('trial','active')));
-- Only we change a request (status, quote, invoice). Customers cancel through pitside_request_cancel.
drop policy if exists "platform updates requests" on public.pitside_requests;
create policy "platform updates requests" on public.pitside_requests for update to authenticated using (public.pitside_is_platform()) with check (public.pitside_is_platform());

-- Payment history: we see all; a company owner sees their own.
drop policy if exists "see payments" on public.pitside_payments;
create policy "see payments" on public.pitside_payments for select to authenticated using (public.pitside_is_platform() or public.pitside_role(org_id) = 'owner');

create or replace function public.pitside_request_cancel(r uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.pitside_requests set status = 'Cancelled', updated_at = now()
   where id = r and status in ('New','Quoted') and public.pitside_role(org_id) in ('owner','manager','storeman','technician');
  if not found then raise exception 'This request can no longer be cancelled here. Phone us.'; end if;
end $$;

create or replace function public.pitside_request_accept(r uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.pitside_requests set status = 'Accepted', updated_at = now()
   where id = r and status = 'Quoted' and public.pitside_role(org_id) in ('owner','manager');
  if not found then raise exception 'Only the owner or a manager can accept a quote.'; end if;
end $$;

-- We record a payment; the paid-until date moves on by the months paid for.
create or replace function public.pitside_pay(o uuid, amt numeric, m int, d date, rf text, nt text) returns date language plpgsql security definer set search_path = '' as $$
declare g public.pitside_orgs; nd date;
begin
  if not public.pitside_is_platform() then raise exception 'Only the platform records payments.'; end if;
  select * into g from public.pitside_orgs where id = o for update; if not found then raise exception 'Company not found.'; end if;
  insert into public.pitside_payments (org_id, paid_on, amount, months, ref, note) values (o, coalesce(d, current_date), amt, coalesce(m, 1), nullif(trim(rf),''), nullif(trim(nt),''));
  nd := (greatest(coalesce(g.paid_until, current_date), current_date) + make_interval(months => coalesce(m, 1)))::date;
  update public.pitside_orgs set paid_until = nd, status = case when status in ('suspended','trial') then 'active' else status end where id = o;
  return nd;
end $$;

create or replace function public.pitside_pay_delete(p uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.pitside_is_platform() then raise exception 'Not allowed.'; end if;
  delete from public.pitside_payments where id = p;
end $$;

revoke all on function public.pitside_request_cancel(uuid), public.pitside_request_accept(uuid), public.pitside_pay(uuid,numeric,int,date,text,text), public.pitside_pay_delete(uuid) from public, anon;
grant execute on function public.pitside_request_cancel(uuid), public.pitside_request_accept(uuid), public.pitside_pay(uuid,numeric,int,date,text,text), public.pitside_pay_delete(uuid) to authenticated;
