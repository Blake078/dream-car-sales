# Dream Car Sales – Vehicle Dealership Website

A fast, mobile-first car dealership website built with plain **HTML, CSS and JavaScript** (no framework, no build step), with **Supabase** (database, login, photo storage) and deployment on **Vercel**. Customers browse vehicles and enquire on **WhatsApp**; the owner manages everything from `/admin/`.

**Start here: [`DREAM-CAR-SALES-SETUP-GUIDE.md`](DREAM-CAR-SALES-SETUP-GUIDE.md)**

## Structure
```
index.html  inventory.html  vehicle.html  about.html  contact.html  404.html
admin/      index (login) · dashboard · vehicles · types · settings
css/        style.css (design system) · admin.css
js/         supabase-config.js (ONLY file to edit) · common.js · vehicles.js · pages.js · auth.js · admin.js
assets/     logo/ · icons/ · images/
database/   schema.sql · policies.sql · storage-policies.sql · admin-setup.sql · verify-security.sql · demo-data.sql (optional)
vercel.json  netlify.toml  .vercelignore  robots.txt
```

## Brand
Logo supplied by the dealership. Colours taken from it: navy `#001C47`, bright blue `#009CFE`.
Contact: WhatsApp and phone **+263 787 307 327**. Email and social handles are **placeholders in [square brackets]** – replace them in Admin → Settings.

## What changed from the Jay Electronix project
Same stack, same file layout, same admin-login approach (single administrator, Supabase Auth, Row Level Security). Products became vehicles; the cart and WhatsApp checkout were removed; an enquiry counter, vehicle types, availability status (Available / Reserved / Sold), search filters and automatic photo shrinking (full size + thumbnail) were added.
