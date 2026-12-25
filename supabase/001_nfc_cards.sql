-- STEP 1: run in Supabase > SQL Editor BEFORE deploying the new code.
-- Only adds things; the current website keeps working. Safe to run again.
begin;

-- No two certificates may share a number (stops here if duplicates already exist).
create unique index if not exists certificates_certificate_id_key
  on public.certificates (certificate_id);

alter table public.certificates add column if not exists model_number text;

create table if not exists public.nfc_cards (
  id             uuid primary key default gen_random_uuid(),
  token          text not null unique,
  certificate_id text references public.certificates (certificate_id) on delete set null,
  chip_type      text not null default 'NTAG215',
  status         text not null default 'active' check (status in ('active', 'revoked')),
  tap_count      integer not null default 0,
  last_tapped_at timestamptz,
  created_at     timestamptz not null default now(),
  revoked_at     timestamptz
);
create index if not exists nfc_cards_certificate_id_idx on public.nfc_cards (certificate_id);

-- Card tokens are private: only the website's server may read them.
alter table public.nfc_cards enable row level security;
revoke all on public.nfc_cards from anon, authenticated;
grant select, insert, update, delete on public.nfc_cards to service_role;

-- Running number that never reuses a deleted certificate's number.
create sequence if not exists public.certificate_number_seq;
revoke all on sequence public.certificate_number_seq from anon, authenticated;
grant usage on sequence public.certificate_number_seq to service_role;
select setval(
  'public.certificate_number_seq',
  greatest(
    (select coalesce(max(substring(certificate_id from '^VRA-SNK-\d{4}-(\d+)$')::bigint), 0) + 1
       from public.certificates),
    (select last_value + case when is_called then 1 else 0 end from public.certificate_number_seq)
  ),
  false
);

create or replace function public.next_certificate_id() returns text
language sql volatile set search_path = '' as $$
  select 'VRA-SNK-' || to_char(now() at time zone 'Asia/Bangkok', 'YYYY') || '-' ||
         case when n < 1000000 then lpad(n::text, 6, '0') else n::text end
  from (select nextval('public.certificate_number_seq') as n) s;
$$;

create or replace function public.record_card_tap(p_token text) returns void
language sql volatile set search_path = '' as $$
  update public.nfc_cards
     set tap_count = tap_count + 1, last_tapped_at = now()
   where token = p_token and status = 'active';
$$;

revoke all on function public.next_certificate_id() from public, anon, authenticated;
revoke all on function public.record_card_tap(text) from public, anon, authenticated;
grant execute on function public.next_certificate_id() to service_role;
grant execute on function public.record_card_tap(text) to service_role;

commit;
