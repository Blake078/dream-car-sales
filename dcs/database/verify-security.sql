-- ============================================================================
-- DREAM CAR SALES – SECURITY CHECK (read-only, safe to run any time)
-- ============================================================================
-- CHECK 1: RLS must be ON (rowsecurity = true) for all 5 tables.
select tablename, rowsecurity from pg_tables
where schemaname = 'public'
  and tablename in ('vehicles', 'vehicle_types', 'admin_profiles', 'site_settings', 'enquiries')
order by tablename;

-- CHECK 2: policies that exist (all 5 tables should appear).
select tablename, policyname, cmd, roles from pg_policies
where schemaname = 'public' order by tablename, policyname;

-- CHECK 3: storage rules (4 policies expected).
select policyname, cmd, roles from pg_policies
where schemaname = 'storage' and tablename = 'objects' and policyname like '%vehicle images%'
order by policyname;

-- CHECK 4: bucket exists and is public.
select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'vehicle-images';

-- CHECK 5: exactly ONE administrator.
select count(*) as number_of_admins from public.admin_profiles where is_active;

-- CHECK 6: expected result  false
select has_function_privilege('anon', 'public.is_admin()', 'execute') as anon_can_run_is_admin;

-- CHECK 7: visitors must NOT be able to read enquiries. Expected: false
select has_table_privilege('anon', 'public.enquiries', 'select') as anon_can_read_enquiries;
