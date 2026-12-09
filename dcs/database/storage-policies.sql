-- ============================================================================
-- DREAM CAR SALES – IMAGE STORAGE           (RUN THIS THIRD, after policies.sql)
-- ----------------------------------------------------------------------------
-- Creates the storage bucket  vehicle-images  for vehicle photos and the hero
-- photo. Anyone may VIEW photos; only the administrator may upload/replace/
-- delete. Only JPG, PNG and WebP up to 5 MB are accepted.
-- Safe to run more than once.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vehicle-images', 'vehicle-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Public can view vehicle images" on storage.objects;
create policy "Public can view vehicle images"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'vehicle-images');

drop policy if exists "Admin can upload vehicle images" on storage.objects;
create policy "Admin can upload vehicle images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'vehicle-images' and public.is_admin());

drop policy if exists "Admin can update vehicle images" on storage.objects;
create policy "Admin can update vehicle images"
  on storage.objects for update to authenticated
  using (bucket_id = 'vehicle-images' and public.is_admin())
  with check (bucket_id = 'vehicle-images' and public.is_admin());

drop policy if exists "Admin can delete vehicle images" on storage.objects;
create policy "Admin can delete vehicle images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'vehicle-images' and public.is_admin());
