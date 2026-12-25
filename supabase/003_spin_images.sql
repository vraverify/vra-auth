-- Adds the 360 view to certificates. Run before deploying. Safe to run again.
alter table public.certificates
  add column if not exists spin_images text[] not null default '{}';
