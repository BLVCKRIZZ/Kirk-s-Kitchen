# Kirk's Kitchen: Supabase setup and owner guide

The public website remains static on GitHub Pages. Supabase supplies live data, image storage and owner sign-in; there is no private server to run. The browser uses only the Supabase project URL and public anon/publishable key. Never put a `service_role` or secret key in this website.

## Part 1 — Create the Supabase project

1. Open [https://supabase.com](https://supabase.com), choose **Start your project**, and sign in or create a Supabase account.
2. Choose **New project** and select or create an organization.
3. Enter a project name such as **Kirks Kitchen**.
4. Create a strong database password and save it somewhere private. It is not the website login password and must not be put in a website file.
5. Choose the closest available project region to Jeffreys Bay, South Africa, then choose **Create new project**. Wait until the project has finished starting.
6. In the project dashboard, open **Project Settings** (gear icon) → **API** (sometimes shown as **API Keys**).
7. Copy the **Project URL** and the **anon / publishable** key. These two public values go into `supabase-config.js` in Part 5. Do not copy a `service_role` or secret key.

## Part 2 — Create the tables, security rules and image bucket

1. In this website folder, open `supabase-schema.sql` in a text editor. Copy its complete contents.
2. In your Supabase project, choose **SQL Editor** → **New query**.
3. Paste the contents of `supabase-schema.sql` and choose **Run**. Confirm that it completes without an error. This creates the three tables, read/write access rules and the public-read, owner-write `site-images` bucket.
4. Open `supabase-seed.sql`, copy its complete contents, and paste it into a new SQL Editor query.
5. Choose **Run**. This inserts the six menu items and current prices, all seven days of opening-hour records (Friday and Saturday open), the current business details and the starting hero image. The seed uses `ON CONFLICT DO NOTHING`, so running it again will not overwrite later edits.

## Part 3 — Create the owner's login and link it securely

1. In Supabase, choose **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter the owner's email and a strong password. If offered a **Confirm email** option, confirm the account so it can sign in straight away. Keep the password private.
3. After the user is created, copy the user's **ID / UID** from the Users list. It is a long UUID, not the email address.
4. Open **SQL Editor** and run the following statement after replacing `PASTE-OWNER-USER-UUID-HERE` with that exact ID:

   ```sql
   update public.site_settings
   set value = jsonb_build_object('user_id', 'PASTE-OWNER-USER-UUID-HERE')
   where key = 'owner_user_id';
   ```

5. Check the result in **Table Editor** → `site_settings`: the `owner_user_id` row's value must contain the newly created user's ID. This is the account the database policies recognize as the only editor.
6. In **Authentication** settings, open the email provider settings and turn off public email sign-ups (the label may be **Allow new users to sign up**). The owner account was created in the dashboard, so public registration is not needed.
7. In **Authentication** → **URL Configuration**, set **Site URL** to your final GitHub Pages site URL, for example `https://YOUR-USER.github.io/YOUR-REPOSITORY/`. Add that same URL and `https://YOUR-USER.github.io/YOUR-REPOSITORY/admin.html` to the allowed redirect URLs if the dashboard requests them. Replace both placeholders with the actual GitHub username and repository name.

## Part 4 — Put the public Supabase keys in the website

1. Open `supabase-config.js`.
2. Replace `PASTE_YOUR_SUPABASE_PROJECT_URL_HERE` with the Project URL from Part 1, keeping the quotation marks.
3. Replace `PASTE_YOUR_SUPABASE_ANON_KEY_HERE` with the anon / publishable key, keeping the quotation marks.
4. Save the file. The anon key is designed to be public; the database policies restrict what it can do. **Never paste the database password, an access token, or the service-role/secret key into this file or any other website file.**

## Part 5 — Publish the files on GitHub Pages

1. Open the existing GitHub repository that hosts this website. If you have not created one, create a repository and upload the website files and folders.
2. Upload the changed and new files from this folder, keeping the `Assets` folder and its subfolders in their existing relative locations. Do not upload a separate copy of the `service_role` key or database password.
3. The new files are `admin.html`, `admin.css`, `admin.js`, `site-data.js`, `supabase-config.js`, `supabase-schema.sql`, `supabase-seed.sql`, and this guide. The updated public pages and `site.js` must be uploaded as well.
4. In the GitHub repository, choose **Settings** → **Pages**. Publish from the same branch and folder currently used by the site (commonly `main` and `/ (root)`), then save if you changed the settings.
5. Wait for the Pages deployment to finish. Open the public site URL and check Home, Menu, About, Contact and Cart.
6. Open the site URL followed by `admin.html` (for example `https://YOUR-USER.github.io/YOUR-REPOSITORY/admin.html`) and sign in with the owner's email and password.
7. The public navigation does not link to the admin page. The admin page has `noindex` directives for search engines, but still keep the URL and owner password private.

## Owner's quick guide

- **Change a price:** Open `admin.html`, sign in, find the dish under **Menu items**, tap **Edit**, change **Price (Rands)**, and tap **Save menu item**. Reload the public Menu page to see the new price. New cart totals and WhatsApp orders use the live price.
- **Mark a dish sold out:** Edit the dish, turn off **Available to order**, then save. It remains listed with a sold-out label and cannot be added to a new order. Turn it back on when available.
- **Add a dish:** Tap **Add a menu item**, enter its name, price, category, display order and (optionally) description and photo, then save. Menu item IDs are made from the dish name; use Edit to change other fields later.
- **Add or replace a photo:** Edit the dish (or add one), tap the photo chooser, and select a picture from the phone or computer. The dashboard resizes it to at most 1200 pixels on either side and compresses it as WebP or JPEG before upload. Save the item to publish it. For the home hero, choose a photo under **Home page hero photo** and save **Business details**.
- **Remove a menu photo:** Edit the dish, tap **Remove this photo**, and save. To restore the original home hero image, tap **Use the original home photo** and save Business details.
- **Change opening hours or add a day:** In **Opening hours**, turn on the day, choose opening and closing times, and save. Turn off a day to mark it closed. The same saved hours appear on Home and Contact.
- **Set holiday hours:** Change the affected days and save before the holiday. Restore the normal days and times afterward. For a full temporary closure, use **We are temporarily closed** under Business details and optionally enter a visitor message; turn it off when reopened.
- **Change business information:** Update the address, WhatsApp phone number, delivery fee, pre-order notice, Instagram link or About text under **Business details and photos**, then save.
- **Check the live site:** Use **View site** at the top of the dashboard. Changes are read from Supabase whenever a page loads; no code change or redeploy is needed for content updates.

## Live-site test checklist

1. **Database setup:** In Supabase Table Editor, confirm `menu_items` contains all six current dishes, `opening_hours` has seven days, and `site_settings` has the business details, About text, hero image, temporary closure and owner ID.
2. **Public read access:** Open Home, Menu, About and Contact in a private/incognito browser window without signing in. The pages should load content and images. The hours shown on Home and Contact should match.
3. **Live price and cart:** In the owner dashboard, change one dish price and save. Open or reload Menu in another tab, add that dish, then open Cart. The live price should be used in the cart total and the generated WhatsApp order text.
4. **Unavailable dish:** Mark one dish sold out and save. Reload Menu; it should show Sold out and not allow adding it. Turn it back on afterward.
5. **Menu editing:** Add a temporary test dish, check that its category, order, description and price appear on Menu, then delete it using the confirmation. Confirm it is gone after reloading.
6. **Photo upload:** Upload a phone/computer photo for a test dish and for the hero. Confirm both appear after a public page reload. Replace or remove the test dish photo and confirm the page updates.
7. **Hours and closure:** Change a day or add a new open day and save. Check the same result on Home and Contact. Test the temporary-closure switch and visitor message, then restore normal settings.
8. **Business content:** Change and save a test pre-order notice or delivery fee. Check Home, Contact and the footer links. Restore the original values if you used a test change.
9. **Owner-only edit access:** Sign out. The dashboard should show the sign-in form. If you create a second test user, that user must not be able to save menu, hours, settings or storage changes; remove the test user afterward.
10. **Database outage fallback:** Temporarily make the project URL unavailable in a local test copy of `supabase-config.js` or disconnect the test browser, then reload a public page. It should show saved/default content rather than a blank page and display a small notice that saved content is being used. Restore the correct URL/key after testing.
11. **Mobile:** Open the site and `admin.html` on a phone-sized screen. Check that the dashboard forms, hours, menu buttons, photo chooser, save messages and View site link are usable.
