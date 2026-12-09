# Dream Car Sales – Test Report

## How it was tested
A real Chromium browser (Playwright) loaded the actual project files, emulating a Pixel 7 phone, a tablet and a desktop. Because no real Supabase project exists yet, Supabase was replaced by a **stand-in that mimics the same rules** (public sees only published vehicles, writes need the admin login, enquiries insert-only for visitors). The SQL files were **not executed on a real PostgreSQL server** in this environment.

## Result: 79 / 79 browser checks passed
- **Public site:** home sections, search panel, vehicle-type tiles with counts, featured/latest (sold and hidden excluded), placeholder email/social shown as non-links, WhatsApp/call numbers; inventory search by make/model, filters for type, make, price, year, mileage, transmission, fuel, availability, sorting, empty state; vehicle page gallery (arrows, thumbnails, lightbox), specs, pre-filled WhatsApp message (name, price, mileage, link), sold/reserved wording, similar vehicles, hidden vehicles not visible, bad links handled; About and Contact pages.
- **Layout:** no horizontal scrolling on phone, tablet or desktop; navigation correct on desktop.
- **Not connected:** friendly notice, no crashes.
- **Admin:** logged-out redirect, wrong password, non-admin refused, dashboard stats, add vehicle with validation, multi-photo upload (4 uploads for 2 photos: full + thumbnail; a 4000 px photo shrinks automatically), edit, remove photo (files deleted from storage), quick Available/Reserved/Sold, quick price, feature, hide/show, delete (photos removed), vehicle types (add, duplicate refused, rename, delete blocked while in use), settings (validation, hero photo, testimonials, appear on the public site), logout.

## NOT tested – needs your real accounts
- The real **Supabase** project (keys, Auth, Storage endpoint) and the **SQL scripts on a real database**. Run `database/verify-security.sql` after setup to confirm RLS is on and the policies exist.
- The real **Vercel** deployment, and the **WhatsApp app** opening on a phone (the link and message text were verified, not the app).
- Real photographs on a slow mobile network.
