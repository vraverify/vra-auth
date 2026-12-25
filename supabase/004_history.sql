-- Change history, and cancelling a certificate instead of deleting it.
-- Run before deploying the code that uses it. Only adds things. Safe to run again.
begin;

alter table public.certificates
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancel_reason text;

create table if not exists public.certificate_history (
  id             bigint generated always as identity primary key,
  certificate_id text not null,
  action         text not null,
  changed_at     timestamptz not null default now(),
  before         jsonb,
  after          jsonb
);
create index if not exists certificate_history_certificate_id_idx
  on public.certificate_history (certificate_id, id desc);

-- Private, and even the website's server can only add to it and read it.
alter table public.certificate_history enable row level security;
revoke all on public.certificate_history from anon, authenticated, service_role;
grant select on public.certificate_history to service_role;

-- A trigger records every change, including ones made by hand in Supabase.
create or replace function public.log_certificate_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and to_jsonb(old) = to_jsonb(new) then
    return null;
  end if;
  insert into public.certificate_history (certificate_id, action, before, after)
  values (
    case when tg_op = 'DELETE' then old.certificate_id else new.certificate_id end,
    lower(tg_op),
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end
  );
  return null;
end;
$$;
revoke all on function public.log_certificate_change() from public, anon, authenticated;

drop trigger if exists certificate_history_log on public.certificates;
create trigger certificate_history_log
  after insert or update or delete on public.certificates
  for each row execute function public.log_certificate_change();

commit;
