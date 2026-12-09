-- ============================================================================
-- DREAM CAR SALES – SECURITY POLICIES        (RUN THIS SECOND, after schema.sql)
-- ----------------------------------------------------------------------------
-- Turns on Row Level Security (RLS) and decides who may do what.
--   PUBLIC VISITORS: read PUBLISHED vehicles, vehicle types, site settings,
--                    and add an enquiry (a WhatsApp/call button tap).
--   THE ADMINISTRATOR: add/edit/delete vehicles and types, change settings,
--                    read and delete enquiries.
--   NOBODY through the website can create or change administrators.
-- Safe to run more than once.
-- ============================================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_profiles ap
    where ap.user_id = (select auth.uid()) and ap.is_active = true
  );
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

alter table public.vehicle_types   enable row level security;
alter table public.vehicles        enable row level security;
alter table public.admin_profiles  enable row level security;
alter table public.site_settings   enable row level security;
alter table public.enquiries       enable row level security;

-- Outer lock: start from nothing, give back only what is needed
revoke all on table public.vehicle_types  from anon, authenticated;
revoke all on table public.vehicles       from anon, authenticated;
revoke all on table public.admin_profiles from anon, authenticated;
revoke all on table public.site_settings  from anon, authenticated;
revoke all on table public.enquiries      from anon, authenticated;

grant select on public.vehicle_types  to anon, authenticated;
grant select on public.vehicles       to anon, authenticated;
grant select on public.site_settings  to anon, authenticated;
grant select on public.admin_profiles to authenticated;
grant select, delete on public.enquiries to authenticated;
grant insert (vehicle_id, vehicle_label, source) on public.enquiries to anon, authenticated;

grant insert, update, delete on public.vehicle_types to authenticated;
grant insert, update, delete on public.vehicles      to authenticated;
grant insert, update         on public.site_settings to authenticated;

-- VEHICLES --------------------------------------------------------------------
drop policy if exists "Public can read published vehicles" on public.vehicles;
create policy "Public can read published vehicles"
  on public.vehicles for select to anon, authenticated
  using (is_published = true);

drop policy if exists "Admin can read all vehicles" on public.vehicles;
create policy "Admin can read all vehicles"
  on public.vehicles for select to authenticated
  using (public.is_admin());

drop policy if exists "Admin can add vehicles" on public.vehicles;
create policy "Admin can add vehicles"
  on public.vehicles for insert to authenticated
  with check (public.is_admin());

drop policy if exists "Admin can edit vehicles" on public.vehicles;
create policy "Admin can edit vehicles"
  on public.vehicles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin can delete vehicles" on public.vehicles;
create policy "Admin can delete vehicles"
  on public.vehicles for delete to authenticated
  using (public.is_admin());

-- VEHICLE TYPES ---------------------------------------------------------------
drop policy if exists "Public can read vehicle types" on public.vehicle_types;
create policy "Public can read vehicle types"
  on public.vehicle_types for select to anon, authenticated using (true);

drop policy if exists "Admin can add vehicle types" on public.vehicle_types;
create policy "Admin can add vehicle types"
  on public.vehicle_types for insert to authenticated with check (public.is_admin());

drop policy if exists "Admin can edit vehicle types" on public.vehicle_types;
create policy "Admin can edit vehicle types"
  on public.vehicle_types for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin can delete vehicle types" on public.vehicle_types;
create policy "Admin can delete vehicle types"
  on public.vehicle_types for delete to authenticated using (public.is_admin());

-- SITE SETTINGS ---------------------------------------------------------------
drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings"
  on public.site_settings for select to anon, authenticated using (true);

drop policy if exists "Admin can add site settings" on public.site_settings;
create policy "Admin can add site settings"
  on public.site_settings for insert to authenticated with check (public.is_admin());

drop policy if exists "Admin can edit site settings" on public.site_settings;
create policy "Admin can edit site settings"
  on public.site_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ENQUIRIES ---------------------------------------------------------------------
-- Visitors may ONLY add a row (about a published vehicle, or a general one).
-- They can never read, change or delete enquiries.
drop policy if exists "Anyone can add an enquiry" on public.enquiries;
create policy "Anyone can add an enquiry"
  on public.enquiries for insert to anon, authenticated
  with check (
    vehicle_id is null
    or exists (select 1 from public.vehicles v where v.id = vehicle_id and v.is_published = true)
  );

drop policy if exists "Admin can read enquiries" on public.enquiries;
create policy "Admin can read enquiries"
  on public.enquiries for select to authenticated using (public.is_admin());

drop policy if exists "Admin can delete enquiries" on public.enquiries;
create policy "Admin can delete enquiries"
  on public.enquiries for delete to authenticated using (public.is_admin());

-- ADMIN PROFILES --------------------------------------------------------------
-- A logged-in person may only see THEIR OWN row. No insert/update/delete policy
-- exists, so nobody can make themselves an administrator through the website.
drop policy if exists "Users can read their own admin profile" on public.admin_profiles;
create policy "Users can read their own admin profile"
  on public.admin_profiles for select to authenticated
  using (user_id = (select auth.uid()));
