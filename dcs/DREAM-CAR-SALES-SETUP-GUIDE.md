# Dream Car Sales – Setup, Deploy & Manage

You need: a free **Supabase** account, a **GitHub** account and a free **Vercel** account. No coding or installs. Use a **new, empty Supabase project** for the dealership (do not reuse the Jay Electronix one).

## Part 1 – Create the database (Supabase)

1. Go to supabase.com → **New project**. Name it `dream-car-sales`, choose a region close to your customers (e.g. South Africa/Europe), set a database password and save it somewhere safe.
2. Open **SQL Editor → New query**. Paste the full contents of each file below **in this order** and press **Run** after each one. Each should say *Success*:
   1. `database/schema.sql`
   2. `database/policies.sql`
   3. `database/storage-policies.sql`
3. Create the administrator login: **Authentication → Users → Add user → Create new user**. Enter the owner's email and a strong password, tick **Auto Confirm User**.
4. Open `database/admin-setup.sql`, replace `PUT-THE-ADMIN-EMAIL-HERE` with that exact email, paste it in the SQL Editor and **Run**. You should see one row with `is_active = true`.
5. (Optional, to check security) run `database/verify-security.sql`. Expect: RLS `true` on 5 tables, 4 storage policies, `number_of_admins = 1`, and both `false` results at the end.
6. (Optional, for a demo) run `database/demo-data.sql` to add 8 sample vehicles without photos. **Delete them before launch** with the line at the bottom of that file.

## Part 2 – Connect the website

1. In Supabase: **Project Settings → API**. Copy the **Project URL** and the **anon / publishable key**.
2. Open `js/supabase-config.js`. Paste them between the quotes in place of `PASTE_YOUR_PROJECT_URL_HERE` and `PASTE_YOUR_ANON_PUBLIC_KEY_HERE`. **Never paste a `service_role` or secret key.**

## Part 3 – Put it online (GitHub + Vercel)

1. On github.com create a **New repository** (e.g. `dream-car-sales`) and upload all the project files (the folder contents, so `index.html` is at the top level).
2. On vercel.com: **Add New → Project → import the GitHub repository**. Leave every build setting empty/default (Framework: *Other*, no build command) and press **Deploy**.
3. After a minute you get a link such as `dream-car-sales.vercel.app`. Open it. To use the dealership's own domain: Vercel project → **Settings → Domains**.
4. Every time you change a file on GitHub, Vercel updates the site automatically.

## Part 4 – First-time admin setup

1. Go to `your-site/admin/` and log in with the administrator email and password.
2. **Settings**: replace everything in `[square brackets]` – email, address, opening hours, Instagram/Facebook/TikTok. Upload a wide **home page background photo** of a vehicle if you have one. Replace the three sample **testimonials** with real customer reviews (or remove them – the section hides itself when empty). Press **Save settings**.
3. **Vehicle types**: rename, add or delete body types to suit your stock.
4. **Inventory → + Add vehicle**: fill in the form and add photos (several at once). Large phone photos are shrunk automatically. The first photo is the main one.

## Daily management (Admin → Inventory)

| To… | Do this |
|---|---|
| Add a vehicle | **+ Add vehicle**, fill in, **Save vehicle** |
| Edit details or photos | **Edit** |
| Change the price | **Price** (quick) or **Edit** |
| Mark Available / Reserved / Sold | Use the dropdown on the vehicle row – the website updates immediately |
| Show on home page "Featured" | **Feature** / **Unfeature** |
| Hide a vehicle without deleting | **Hide** (use **Show** to bring it back) |
| Delete | **Delete** (also deletes its photos; cannot be undone) |

Sold and Reserved vehicles stay visible with a badge until you **Hide** or **Delete** them. The **Dashboard** shows stock counts and how many times visitors tapped WhatsApp/Call buttons (last 7 days, 30 days, all time), the most enquired vehicles and recent enquiries. These count button taps only – they cannot see the WhatsApp chat itself.

## WhatsApp
Every vehicle has an **Enquire** button that opens WhatsApp to **+263 787 307 327** with a pre-filled message containing the year, make, model, price, mileage, transmission, fuel, engine and a link to the vehicle page. To change the number: Admin → Settings → WhatsApp number (digits only, with country code, e.g. `263787307327`).

## Troubleshooting
- **"Website not connected"** – `js/supabase-config.js` still has the placeholders, or the URL/key was copied wrongly.
- **Admin login says the account is not the administrator** – run `admin-setup.sql` with the exact email.
- **"Permission denied" when saving** – `policies.sql` or `storage-policies.sql` was not run, or you are logged out. Log in again.
- **Photos will not upload** – check `storage-policies.sql` ran (bucket `vehicle-images`). Photos must be JPG, PNG or WebP.
- **Site shows no vehicles** – vehicles must have *Show on the website* ticked.
- **Changes on GitHub do not appear** – wait for the Vercel deployment to finish, then refresh (pull down on Android).
