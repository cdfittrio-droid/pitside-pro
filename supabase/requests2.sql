-- Requests, version 2: only the person who sent a request accepts or declines our quote; 50% deposit before work starts, 50% on completion; link to our job card.
alter table public.pitside_requests drop constraint if exists pitside_requests_status_check;
alter table public.pitside_requests add constraint pitside_requests_status_check check (status in ('New','Quoted','Accepted','Declined','Booked','In progress','Done','Cancelled'));
alter table public.pitside_requests add column if not exists accepted_at timestamptz;
alter table public.pitside_requests add column if not exists decline_reason text;
alter table public.pitside_requests add column if not exists deposit_on date;
alter table public.pitside_requests add column if not exists balance_on date;
alter table public.pitside_requests add column if not exists job_ref text;
grant update (status, quote, invoice, paid, our_notes, booked_for, updated_at, deposit_on, balance_on, job_ref) on public.pitside_requests to authenticated;

-- Only the person who sent the request may accept or decline the quote.
create or replace function public.pitside_request_accept(r uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.pitside_requests set status = 'Accepted', accepted_at = now(), updated_at = now()
   where id = r and status = 'Quoted' and created_by = auth.uid() and public.pitside_role(org_id) is not null;
  if not found then raise exception 'Only the person who sent this request can accept the quote.'; end if;
end $$;
create or replace function public.pitside_request_decline(r uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.pitside_requests set status = 'Declined', decline_reason = nullif(trim(why),''), updated_at = now()
   where id = r and status = 'Quoted' and created_by = auth.uid() and public.pitside_role(org_id) is not null;
  if not found then raise exception 'Only the person who sent this request can decline the quote.'; end if;
end $$;
-- Work may not start before the deposit is paid.
create or replace function public.pitside_req_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status in ('In progress','Done') and new.deposit_on is null and coalesce(new.quote, new.invoice, 0) > 0 then
    raise exception 'Record the 50%% deposit before the work starts.'; end if;
  if new.balance_on is not null and new.status <> 'Done' then raise exception 'The balance is paid on completion. Mark the request Done first.'; end if;
  new.paid := new.deposit_on is not null and new.balance_on is not null;
  return new;
end $$;
drop trigger if exists pitside_req_guard on public.pitside_requests;
create trigger pitside_req_guard before update on public.pitside_requests for each row execute function public.pitside_req_guard();
revoke all on function public.pitside_request_decline(uuid,text) from public, anon;
grant execute on function public.pitside_request_decline(uuid,text) to authenticated;
