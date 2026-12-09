-- ============================================================================
-- DREAM CAR SALES – DATABASE SCHEMA              (RUN THIS FILE FIRST)
-- ----------------------------------------------------------------------------
-- Creates the tables, indexes, rules and starting data for the dealership.
-- Safe to run more than once: it will not delete anything you already added.
--
-- USE A NEW, EMPTY SUPABASE PROJECT for the dealership (do not reuse the
-- Jay Electronix project).
--
-- HOW TO RUN: Supabase -> SQL Editor -> New query -> paste ALL of this file
-- -> press RUN. You should see "Success. No rows returned".
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Helper: automatically refresh "updated_at" whenever a row changes
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- VEHICLE TYPES  (SUV, Sedan, Pickup ... used for "Browse by vehicle type")
-- ---------------------------------------------------------------------------
create table if not exists public.vehicle_types (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null,
  description text,
  sort_order  integer not null default 100,           -- smaller number = shown first
  created_at  timestamptz not null default now(),
  constraint vehicle_types_name_length check (char_length(btrim(name)) between 1 and 80),
  constraint vehicle_types_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint vehicle_types_name_key unique (name),
  constraint vehicle_types_slug_key unique (slug)
);

-- ---------------------------------------------------------------------------
-- VEHICLES
-- ---------------------------------------------------------------------------
create table if not exists public.vehicles (
  id              uuid primary key default gen_random_uuid(),
  make            text not null,                         -- e.g. Toyota
  model           text not null,                         -- e.g. Hilux
  variant         text,                                  -- e.g. 2.4 GD-6 Raider
  year            integer not null,                      -- year of manufacture
  price           numeric(10, 2) not null,               -- USD
  old_price       numeric(10, 2),                        -- previous price (shown crossed out)
  mileage         integer,                               -- kilometres
  engine_capacity integer,                               -- cc, e.g. 2393
  transmission    text not null default 'automatic',
  fuel_type       text not null default 'petrol',
  condition       text not null default 'used',
  body_type_id    uuid references public.vehicle_types (id) on delete restrict,
  color           text,
  drive_type      text,                                  -- e.g. 2WD, 4WD
  seats           integer,
  description     text,
  features        jsonb not null default '[]'::jsonb,        -- ["Air conditioning","Bluetooth", ...]
  specifications  jsonb not null default '[]'::jsonb,        -- [{"label":"Doors","value":"4"}, ...]
  images          jsonb not null default '[]'::jsonb,        -- [{"path","url","thumb_path","thumb_url"}, ...]
  availability    text not null default 'available',     -- available | reserved | sold
  featured        boolean not null default false,
  is_published    boolean not null default true,         -- false = hidden from the public website
  search_text     text not null default '',              -- filled automatically (make + model + variant + year)
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint vehicles_make_length   check (char_length(btrim(make)) between 1 and 60),
  constraint vehicles_model_length  check (char_length(btrim(model)) between 1 and 80),
  constraint vehicles_year_range    check (year between 1950 and 2100),
  constraint vehicles_price_range   check (price >= 0 and price <= 99999999),
  constraint vehicles_old_price     check (old_price is null or (old_price >= 0 and old_price <= 99999999)),
  constraint vehicles_mileage       check (mileage is null or (mileage >= 0 and mileage <= 5000000)),
  constraint vehicles_engine        check (engine_capacity is null or (engine_capacity between 50 and 20000)),
  constraint vehicles_seats         check (seats is null or (seats between 1 and 80)),
  constraint vehicles_transmission  check (transmission in ('manual', 'automatic')),
  constraint vehicles_fuel          check (fuel_type in ('petrol', 'diesel', 'hybrid', 'electric')),
  constraint vehicles_condition     check (condition in ('new', 'used')),
  constraint vehicles_availability  check (availability in ('available', 'reserved', 'sold')),
  constraint vehicles_features_array check (jsonb_typeof(features) = 'array'),
  constraint vehicles_specs_array    check (jsonb_typeof(specifications) = 'array'),
  constraint vehicles_images_array   check (jsonb_typeof(images) = 'array')
);

create index if not exists vehicles_public_idx       on public.vehicles (is_published, availability, created_at desc);
create index if not exists vehicles_body_type_idx    on public.vehicles (body_type_id);
create index if not exists vehicles_make_idx         on public.vehicles (lower(make));
create index if not exists vehicles_price_idx        on public.vehicles (price);
create index if not exists vehicles_year_idx         on public.vehicles (year);
create index if not exists vehicles_mileage_idx      on public.vehicles (mileage);
create index if not exists vehicles_featured_idx     on public.vehicles (featured) where featured;

-- Keep updated_at fresh
drop trigger if exists vehicles_set_updated_at on public.vehicles;
create trigger vehicles_set_updated_at
  before update on public.vehicles
  for each row execute function public.set_updated_at();

-- Keep search_text (used by the "search by make and model" box) up to date
create or replace function public.vehicles_set_search_text()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_text := lower(
    coalesce(new.make, '') || ' ' || coalesce(new.model, '') || ' ' ||
    coalesce(new.variant, '') || ' ' || coalesce(new.year::text, '')
  );
  return new;
end;
$$;

drop trigger if exists vehicles_set_search_text on public.vehicles;
create trigger vehicles_set_search_text
  before insert or update on public.vehicles
  for each row execute function public.vehicles_set_search_text();

-- ---------------------------------------------------------------------------
-- ADMIN PROFILES  (who is allowed to manage the website)
-- Only ONE administrator is allowed (see the unique index below).
-- ---------------------------------------------------------------------------
create table if not exists public.admin_profiles (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references auth.users (id) on delete cascade,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists admin_profiles_single_admin on public.admin_profiles ((true));

-- ---------------------------------------------------------------------------
-- SITE SETTINGS  (one single row, id = 1) – edited from Admin -> Settings
-- Values in [square brackets] are PLACEHOLDERS. Replace them in Admin -> Settings.
-- ---------------------------------------------------------------------------
create table if not exists public.site_settings (
  id                 integer primary key default 1,
  business_name      text not null default 'Dream Car Sales',
  tagline            text,
  whatsapp_primary   text not null default '263787307327',
  phone              text,
  email              text,
  address            text,
  opening_hours      text,
  instagram          text,
  facebook           text,
  tiktok             text,
  hero_title         text,
  hero_subtitle      text,
  hero_image_url     text,
  about_text         text,
  testimonials       jsonb not null default '[]'::jsonb,   -- [{"name","vehicle","text"}, ...]
  updated_at         timestamptz not null default now(),
  constraint site_settings_single_row check (id = 1),
  constraint site_settings_wa check (whatsapp_primary ~ '^[0-9]{8,15}$'),
  constraint site_settings_phone check (phone is null or phone ~ '^[0-9]{8,15}$'),
  constraint site_settings_testimonials_array check (jsonb_typeof(testimonials) = 'array')
);

drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- ENQUIRIES  (a row is saved each time a visitor taps a WhatsApp / call button)
-- This only counts button taps – it cannot see the WhatsApp conversation.
-- ---------------------------------------------------------------------------
create table if not exists public.enquiries (
  id            uuid primary key default gen_random_uuid(),
  vehicle_id    uuid references public.vehicles (id) on delete set null,
  vehicle_label text,                                   -- kept even if the vehicle is later deleted
  source        text not null default 'general',
  created_at    timestamptz not null default now(),
  constraint enquiries_source check (source in ('vehicle_page', 'vehicle_card', 'general', 'floating_button', 'contact_page', 'call')),
  constraint enquiries_label_length check (vehicle_label is null or char_length(vehicle_label) <= 200)
);

create index if not exists enquiries_created_idx on public.enquiries (created_at desc);
create index if not exists enquiries_vehicle_idx on public.enquiries (vehicle_id);

-- ---------------------------------------------------------------------------
-- STARTING DATA: dealership settings (placeholders are in [square brackets])
-- ---------------------------------------------------------------------------
insert into public.site_settings
  (id, business_name, tagline, whatsapp_primary, phone, email, address, opening_hours,
   instagram, facebook, tiktok, hero_title, hero_subtitle, about_text, testimonials)
values
  (1,
   'Dream Car Sales',
   'Quality vehicles. Clear prices. Easy enquiries.',
   '263787307327',
   '263787307327',
   '[info@dreamcarsales.co.zw]',
   '[Dealership street address, City]',
   E'[Mon – Fri: 8:00 – 17:00]\n[Saturday: 8:00 – 13:00]',
   '[@dreamcarsales]',
   '[dreamcarsales]',
   '[@dreamcarsales]',
   'Premium Cars. Better Deals.',
   'Discover a wide range of quality new and pre-owned vehicles at unbeatable prices.',
   E'Dream Car Sales is a vehicle dealership. Browse our stock online, see photos, prices and full specifications, and message us on WhatsApp to ask questions or arrange a viewing.\n\nOur team will gladly help you find the right vehicle for your needs and budget.',
   '[
     {"name":"[Customer name]","vehicle":"[Vehicle bought]","text":"[Sample testimonial – replace with a real customer review in Admin → Settings.] Friendly service and the car was exactly as described."},
     {"name":"[Customer name]","vehicle":"[Vehicle bought]","text":"[Sample testimonial – replace with a real customer review in Admin → Settings.] Easy to enquire on WhatsApp and quick replies."},
     {"name":"[Customer name]","vehicle":"[Vehicle bought]","text":"[Sample testimonial – replace with a real customer review in Admin → Settings.] A smooth, honest buying experience."}
   ]'::jsonb)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- STARTING DATA: vehicle types (rename / add / delete later in the admin)
-- ---------------------------------------------------------------------------
insert into public.vehicle_types (name, slug, description, sort_order) values
  ('SUVs & 4x4',       'suv',        'Sport utility vehicles and 4x4s',      10),
  ('Sedans',           'sedan',      'Saloon cars',                          20),
  ('Hatchbacks',       'hatchback',  'Compact hatchbacks',                   30),
  ('Pickups',          'pickup',     'Single and double cab pickups',        40),
  ('Vans & Minibuses', 'van',        'Vans, minibuses and people carriers',  50),
  ('Station Wagons',   'wagon',      'Station wagons and estates',           60),
  ('Sports & Coupes',  'coupe',      'Coupes and sports cars',               70)
on conflict (slug) do nothing;
