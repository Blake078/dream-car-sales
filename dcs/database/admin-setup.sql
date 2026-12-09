-- ============================================================================
-- DREAM CAR SALES – MAKE ONE PERSON THE ADMINISTRATOR     (RUN THIS FOURTH)
-- ----------------------------------------------------------------------------
-- BEFORE running:
--   1. Supabase -> Authentication -> Users -> Add user -> Create new user.
--      Enter an email and password and tick "Auto Confirm User".
--   2. Replace PUT-THE-ADMIN-EMAIL-HERE below with that SAME email.
--      Keep the quote marks and semicolon. Change nothing else.
--   3. Press RUN.
-- The password is never written in this file. Only ONE administrator is allowed.
-- ============================================================================

do $$
declare
  admin_email text := 'PUT-THE-ADMIN-EMAIL-HERE';   -- <<< CHANGE ONLY THIS LINE
  admin_uid   uuid;
begin
  select id into admin_uid from auth.users
  where lower(email) = lower(btrim(admin_email)) limit 1;

  if admin_uid is null then
    raise exception 'No user found with the email "%". Create the user first (Authentication -> Users -> Add user) and make sure the email matches exactly.', admin_email;
  end if;

  insert into public.admin_profiles (user_id, is_active)
  values (admin_uid, true)
  on conflict (user_id) do update set is_active = true;

  raise notice 'Done. % is now the Dream Car Sales administrator.', admin_email;
end
$$;

-- You should see ONE row with your email and is_active = true.
select ap.id, u.email, ap.is_active, ap.created_at
from public.admin_profiles ap join auth.users u on u.id = ap.user_id;

-- CHANGING THE ADMINISTRATOR: run  delete from public.admin_profiles;  then edit
-- the email above and run the top part again.
