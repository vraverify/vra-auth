-- STEP 2: run ONLY AFTER the new code is live and creating a certificate works.
-- The old admin page stops working after this. Safe to run again.
begin;

-- Public: may read certificates, may not add, change or delete them.
alter table public.certificates enable row level security;
revoke insert, update, delete, truncate on public.certificates from anon, authenticated;
grant select on public.certificates to anon, authenticated;
grant select, insert, update, delete on public.certificates to service_role;
drop policy if exists "vra public read" on public.certificates;
create policy "vra public read" on public.certificates
  for select to anon, authenticated using (true);

-- Public: may not add, replace or delete certificate photos.
-- "Restrictive" overrides any looser policy; other buckets are unaffected.
drop policy if exists "vra no public photo insert" on storage.objects;
create policy "vra no public photo insert" on storage.objects
  as restrictive for insert to anon, authenticated
  with check (bucket_id <> 'certificate-images');

drop policy if exists "vra no public photo update" on storage.objects;
create policy "vra no public photo update" on storage.objects
  as restrictive for update to anon, authenticated
  using (bucket_id <> 'certificate-images') with check (bucket_id <> 'certificate-images');

drop policy if exists "vra no public photo delete" on storage.objects;
create policy "vra no public photo delete" on storage.objects
  as restrictive for delete to anon, authenticated
  using (bucket_id <> 'certificate-images');

commit;
