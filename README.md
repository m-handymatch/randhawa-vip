# localconnect.site

Connecting neighbors. The first feature: local news for signed-in users, matched to the ZIP code on their profile.

Runs on the Supabase project **zip-zcta** (`pipzvzxcfvsxyiwmqpyv`, region us-west-1).

## How it works

1. A user signs up with Supabase Auth. A profile is created automatically; pass `zip` (and optionally `display_name`) as user metadata at sign-up, or let them set it later.
2. The app calls the `local-news` Edge Function with the user's session token.
3. The function reads the profile ZIP (or `?zip=12345`), looks it up in `zip_zcta` to get city, state and ZCTA, and returns up to 30 headlines for that city plus up to 5 **nearby places** saved on the profile. People pick those from a dropdown of the 15 cities closest to their ZIP (the `nearby_cities` database function, which measures miles between Census 2020 ZCTA centroids in `zcta_centroids`). Places are saved as "City, ST".
4. The home city uses NewsData.io and the Google News search feed; nearby places use Google News only (no credits). Each place gets a fair share of the list, Google headlines must name the place and the search requires the state name. Results are cached per place for 3 hours in `local_news_cache`. Only headlines, short summaries and links are returned.

## Setup

- Add the secret `NEWSDATA_API_KEY` in Supabase: **Edge Functions → Secrets**. Optional: `NEWS_CACHE_HOURS`.
- The function only answers browsers on `https://localconnect.site`, `https://www.localconnect.site` and `http://localhost`. Change `ALLOWED_ORIGINS` in the function if the site lives elsewhere, then redeploy.

## Calling it from the site

```js
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
const supabase = createClient('https://pipzvzxcfvsxyiwmqpyv.supabase.co', 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN');

// Sign up with a ZIP
await supabase.auth.signUp({ email, password, options: { data: { zip: '94110', display_name: 'Mike' } } });

// Update ZIP later
await supabase.from('profiles').update({ zip: '94110' }).eq('id', (await supabase.auth.getUser()).data.user.id);

// Get local news
const { data: { session } } = await supabase.auth.getSession();
const res = await fetch('https://pipzvzxcfvsxyiwmqpyv.supabase.co/functions/v1/local-news', {
  headers: { Authorization: `Bearer ${session.access_token}` }
});
const { location, articles } = await res.json();
```

## The website

`index.html`, `assets/style.css`, `assets/app.js`: a plain static site, no build step.

- Signed out: sign up (first name, ZIP, email, password) or sign in. The ZIP is checked as you type and shows the city.
- Signed in: a street of houses with yours lit up and your ZIP on the mailbox, a greeting, your neighborhood, a box to change your ZIP, and local headlines that link to the original stories.

### Publish it (Cloudflare Workers)

The site lives in `public/`; `src/worker.js` runs first on every request and lets in only the IPs in the variable `ALLOWED_IPS`: comma-separated addresses or ranges such as `98.97.0.0/16` (IPv4 or IPv6). Empty = everyone blocked. `keep_vars` in `wrangler.jsonc` keeps dashboard variables across deploys; ignore Cloudflare's suggestion to copy them into the config (the repo is public). `wrangler.jsonc` ties them together.

1. Cloudflare → **Workers & Pages → Create application → Import a repository** → `m-handymatch/randhawa-vip`.
2. Build command: leave empty. Deploy command: `npx wrangler deploy`. Deploy.
3. **Settings → Variables and Secrets** → add `ALLOWED_IPS` (type Text) → Deploy.
4. **Settings → Domains & Routes → Add → Custom domain** → `localconnect.site`.
5. Supabase (zip-zcta) → **Authentication → URL Configuration**: Site URL `https://localconnect.site`, Redirect URL `https://localconnect.site/**`.

### Private: only your IP (Cloudflare)

- Website: `src/worker.js` lets in only the IPs in the Worker variable `ALLOWED_IPS`. Covers localconnect.site and the *.workers.dev address.
- Optional extra layer: Cloudflare **Security → Security rules → Create rule → Custom rules**, block when `not ip.src in {YOUR.IP}`.
- News function: Supabase secret `ALLOWED_IPS` (same format, addresses or ranges). Unset = open to everyone.

To use the localconnect.site domain later: add it under Settings → Pages → Custom domain, point the DNS records GitHub shows, then update the Site URL in Supabase.

## Files

- `public/`: the website (`index.html`, `assets/`)
- `src/worker.js`, `wrangler.jsonc`: Cloudflare Worker that serves the site behind the IP gate
- `supabase/schema.sql`: tables, security rules and sign-up trigger (already applied)
- `supabase/functions/local-news/index.ts`: the Edge Function (already deployed)

ZIP data: UDS Mapper ZIP Code to ZCTA Crosswalk 2022 (HRSA), 2020 Census ZCTAs.

## About your city card

The dashboard shows a card for the signed-in person's city, loaded in their browser:

- **Summary**: the first three sentences of the city's English Wikipedia article ("City, State" title first). Shown with credit and a link to CC BY-SA 4.0.
- **Photo**: the article's lead image, only if Wikimedia Commons lists a free license (CC BY, CC BY-SA, CC0, public domain or GFDL; no NC/ND). The photographer and license are shown under it.
- **City website**: the "official website" (P856) from Wikidata.
- **Map**: an OpenStreetMap embed centred on the ZIP's ZCTA centroid, credited to OpenStreetMap contributors. OSM's free tiles are for light use; switch to a paid tile provider if the site goes public with real traffic.

Photos from city websites aren't used: state and local government works can be copyrighted.

## Upcoming events

The left column under the city card lists upcoming events for the home city and the nearby cities on the profile, from the `local-events` edge function.

- **Source:** Google Events results through [SerpApi](https://serpapi.com) (`engine=google_events`, query "Events in City, State"). Each event links to its source.
- **Key:** the secret `SERPAPI_KEY` (Supabase dashboard → Edge Functions → Secrets).
- **Staying free:** SerpApi's free plan is 250 searches a month. Each city is searched at most once a day (`EVENTS_CACHE_HOURS`, default 24) and saved in `local_events_cache`. Every search also takes a slot from a monthly budget in `serpapi_usage` (`EVENTS_MONTHLY_LIMIT`, default 240). When the budget runs out, the saved results are shown until next month.
- Up to 20 events, the next ones first; past events are dropped.

## Around your city: weather, alerts, air, county, home values

All loaded in the visitor's browser from free public sources (no keys), except home values:

- **Weather and alerts:** National Weather Service (`api.weather.gov`), for the ZIP's centroid. Active alerts show in the third tile, colored by seriousness (most serious first).
- **Air quality:** US AQI from [Open-Meteo](https://open-meteo.com/) (CC BY 4.0).
- **County:** the city's county, county seat and county website from Wikidata.
- **Home values:** Zillow Home Value Index (typical home value and 12-month change) per city, shown in the Open houses list. The GitHub Action `.github/workflows/home-values.yml` downloads Zillow Research's public ZHVI CSVs on the 20th of each month and writes small per-state files to `public/data/home-values/` (run it by hand from the Actions tab anytime). Zillow requires clear attribution, which the page shows.

## Member pages (name.localconnect.site) and the neighborhood forum

- **Pages:** a signed-in member claims an address (3–30 letters, numbers or single dashes; words like www, admin, mail are reserved) in "Your page" on the main site. `<name>.localconnect.site` is served by the Worker from `public/member.html` + `assets/member.js`, which load the member's page and posts with the public key. Pages and posts are readable by anyone; writing happens only on localconnect.site.
- **Forum:** posts from all member pages, shown on the main site in "Neighborhood forum" (near you = your city + your nearby cities, or everywhere), with replies, Report, Delete (own posts) and admin Hide. Code: `public/assets/forum.js`.
- **Database (zip-zcta project):** `member_sites`, `posts`, `replies`, `reports`, `admins`, functions `forum_feed`, `open_reports`, `am_i_admin`, and guards in the `private` schema. Created by the migrations `member_pages_and_forum` and `forum_feed_and_autohide_fix` (Supabase dashboard → Database → Migrations).
- **Safety:** row-level security everywhere; triggers set author, city and page name (people can't fake them); limits of 10 posts and 60 replies a day (30 s / 10 s apart); 3 reports from different people hide a post or reply until an admin reviews it; admins (table `admins`) see reports in the forum sidebar.
- **Rules:** `public/rules.html`; agreeing is required at sign-up.

### Turning it on (Cloudflare dashboard)
1. DNS → Records → Add: type **AAAA**, name **\***, IPv6 **100::**, Proxied (orange cloud).
2. Workers & Pages → randhawa-vip → Settings → Domains & Routes → Add → **Route**: `*.localconnect.site/*`, zone localconnect.site.
3. When ready to open the site to everyone: Settings → Variables and Secrets → set **ALLOWED_IPS** to `*`. (Also delete any `ALLOWED_IPS` secret on the Supabase edge functions, if one was set.)


## Domain (Nov 2026)

- **localconnect.site is the only address.** Member pages are `<name>.localconnect.site`; `www.localconnect.site` redirects to the bare domain. The admin page stays on mandeepsr.us.
- **randhawa.vip is disconnected.** The Worker answers any other domain with a 404, and the Supabase functions no longer accept requests from it. The Worker and repo keep the name `randhawa-vip` (renaming the Worker would break the GitHub deploy link).
- **Public since Nov 28, 2026:** `SITE_IS_PUBLIC` in `src/worker.js` is `true`, so anyone can open localconnect.site. The admin page on mandeepsr.us stays locked to `ADMIN_IPS` (or `LOCK_TO_IPS`). Set `SITE_IS_PUBLIC` back to `false` to make the site private again.
- Cloudflare for localconnect.site: Worker custom domains `localconnect.site` and `www.localconnect.site`, DNS `AAAA *` → `100::` proxied, Worker route `*.localconnect.site/*`. Leave the MX records alone (they carry the site's email).
- Supabase (zip-zcta) → Authentication → URL Configuration: Site URL `https://localconnect.site`, Redirect URL `https://localconnect.site/**`.

## Farmers markets

The top of the Local events box lists farmers markets within 6 miles of the home city and the picked nearby cities. The data is the USDA National Farmers Market Directory (USDA AMS Local Food Portal export), refreshed every Monday by `.github/workflows/farmers-markets.yml` (`scripts/farmers_markets.py`) into `public/data/farmers-markets/{lat}_{lon}.json`, one file per 1-degree square. Duplicate listings within about 250 m keep the most recently updated one. The directory has no reliable hours, so the box asks people to check before they go.

## Local businesses (admin only)

`public.businesses` holds local businesses from Overture Maps Places (CDLA-Permissive-2.0): name, category, address, ZIP, website, phone and email when listed. Only site admins can read it (RLS uses `private.is_admin()`).

**Loads as the site grows.** When a member saves a home ZIP or nearby cities, a database trigger queues the 0.25-degree squares (about 17 by 14 miles) around them in `public.business_areas`. Every 6 hours the **Extract local businesses** GitHub Action asks the `businesses-import` function for up to 3 queued squares, downloads those businesses from Overture and sends them back. The Action proves who it is with GitHub's built-in OIDC token, so no secret is stored anywhere, and nothing is committed to this public repo. Failed squares are retried after 12 hours.

The free Supabase plan allows 500 MB. Loading pauses when the database passes 420 MB (the queued squares get a note saying so); upgrade to Pro to keep going. A dense square like San Francisco is about 100,000 businesses / 40 MB.

Any other area, by hand: make a one-time token in Supabase SQL (20 minutes):
`insert into private.import_tokens (token, purpose, expires_at) values (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'businesses', now() + interval '20 minutes') returning token;`
then run the Action with a bounding box (`west,south,east,north`) and that token.

Don't send cold email to this list through Resend (its policy forbids unsolicited email, and it also sends the site's sign-in mail).

## Admin page (mandeepsr.us)

`mandeepsr.us` shows `public/admin/` and nothing else. The Worker always locks it to `ADMIN_IPS` (or, if that isn't set, `LOCK_TO_IPS` / `ALLOWED_IPS`), even after the main site goes public, and the `/admin/` files return 404 on every other domain. The page also asks for your site sign-in, and the data (`admin_ledger`, `admin_next`, `admin_stats()`) is readable only by admins, so the IP lock is not the only lock.

To set it up: Cloudflare → Workers & Pages → randhawa-vip → Settings → Domains & Routes → Add → Custom domain → `mandeepsr.us` (and `www.mandeepsr.us`).
Costs can be edited on the page ("Edit costs"); "Next up" items can be ticked off there.

## Access log (admin page → People and access)

The Worker records page visits, blocked visits (IP not on the allowlist) and sign-in events in `public.access_log`, with the visitor's IP address and Cloudflare's IP-based location (city, region, ZIP, country, network) and browser. The sign-in, sign-up, sign-out and password forms report each attempt to `POST /api/access`; database triggers add "account created" and "email confirmed". Entries older than 180 days are deleted whenever the admin page loads.

- **Switch it on:** add the secret `LOG_KEY` to the Worker in Cloudflare (Settings → Variables and Secrets). The database only accepts entries signed with that key (its SHA-256 is stored in `private.app_settings`). Without it, nothing is logged and the site works as before.
- **Read it:** only admins, through `admin_access_summary()`, `admin_people()`, `admin_access_log()` and `admin_access_ips()`. SQL in `supabase/access_log.sql`.
- Location comes from the IP address, so it's the internet provider's area, not the member's home. The privacy page says what's logged.

## Agent pages (Nov 28)

Members can tick "I'm a real estate agent" in **Your page** (brokerage and license number required). Their name.localconnect.site page then shows their headshot, license, call/message buttons, a photo gallery, homes sold and a contact form.

- Editor: "Photos, homes sold & messages" in Your page (`public/assets/agent.js`). Photos are resized in the browser (which also strips location data) and uploaded to the public Storage bucket `member-photos`, in a folder named after the member's user id. Limits: 24 photos, 100 homes sold, 3 MB per file.
- Contact form: visitors call `public.send_lead()` (spam trap field, 10 messages per page per hour, 5 per sender per day). Messages land in `agent_leads`; only the agent and admins can read them. There is no email notification yet.
- SQL: `supabase/agent_pages.sql` (migration `agent_pages`).
- **Stats tab** (agents): `public.my_page_stats(days)` counts visits to the member's own page from `access_log`, without bots or the member's own visits.
- **Market snapshot** on agent pages: `scripts/market.py` (workflow "Refresh market snapshot", monthly on the 20th and whenever the script changes) writes `public/data/market/<ZIP prefix>.json` from Zillow Research: ZIP home values for 25 months and rent; metro days to pending, homes for sale and Market Heat Index. Agents pick up to 3 ZIPs in Your page; until the data exists the page falls back to `data/home-values/`.

## Countries (Nov 28)

localconnect.site and every member page only open for visitors Cloudflare places in the **United States (including its territories) or India** (`ALLOWED_COUNTRIES` in `src/worker.js`). Everyone else gets a short "available in the United States and India" page, and the visit is logged as `blocked` with the country. Addresses in `ADMIN_IPS` always get in. The admin site (mandeepsr.us) keeps its own IP lock.

## Neighbors' garage and estate sales (Nov 29)

Members post sales from **Post your sale** in the Garage & estate sales box (`public/assets/sales.js`): type, title, street address, ZIP, first and last day (up to 7 days, starting within 60 days), hours, details and up to 6 photos (Storage bucket `sale-photos`, each member's own folder). Up to 3 upcoming sales per member.

- The box lists upcoming sales within 15 miles of the member's ZIP (`public.sales_near`), nearest first by date. Each opens in a window with photos, hours and directions, and has a share link `localconnect.site/#sale-<id>` (`public.sale_by_id`, works for visitors who aren't signed in).
- The street address stays hidden until the day before the sale (Pacific time) unless the poster ticks "Show my street address right away". Visitors never read the `sales` table directly.
- Sales drop off after their last day. Admins can hide one by setting `is_hidden` (Supabase table editor) or delete it.
- SQL: `supabase/sales.sql` (migration `member_sales`).
- **Garage sales button** opens web results inside the box: edge function `garage-search` searches Google (SerpApi, pages from the past week) for garage/yard sales in the member's towns. Results are saved per set of towns in `garage_search_cache` for `GARAGE_CACHE_HOURS` (default 72) and share the SerpApi monthly budget with events. The search only runs when someone opens the results.

## Health news (Nov 29)

The **Health news** box (below the four main boxes) shows health headlines from The Epoch Times, NPR, Fox News, CBS News, ABC News, ScienceDaily and KFF Health News, newest first, with a filter button per outlet. Edge function `health-news` reads each outlet's public health RSS feed at most every `HEALTH_CACHE_HOURS` (default 2), keeps the 8 newest stories per outlet from the last 10 days in `health_news_cache`, and returns only the headline, link, outlet and time; every headline opens the story on the outlet's own site. To add or drop an outlet, edit `FEEDS` in `supabase/functions/health-news/index.ts` and redeploy.

## Wellness digest (Nov 29)

The Health news box is now **Wellness**. At the top, a daily digest written by Claude (edge function `wellness-digest`, model `WELLNESS_MODEL`, default `claude-haiku-5-5`) groups the saved health headlines into 3–5 themes, credits the outlets and links every point to its stories. It only restates the headlines (titles and outlets are all it receives), gives no medical advice, and is labelled as AI-written. One digest per Pacific day, saved in `wellness_digest`; the first visitor of the day triggers it. Needs the Supabase secret `ANTHROPIC_API_KEY`; without it the digest is simply hidden.

## Find a doctor (Nov 29)
Members' "Find a doctor" section (`public/assets/doctors.js`), searching around the member's ZIP.
- **Data:** Medicare's Doctors and Clinicians data (CMS Provider Data Catalog): California clinicians (`mj5m-pzi6`), facility affiliations for California facilities (`27ea-46a8`, CCNs starting `05`), and facility names (hospitals, nursing homes, home health, hospice, dialysis, rehab, long-term care hospitals).
- **Loader:** edge function `doctor-load` (`supabase/functions/doctor-load`). pg_cron job `doctor-load-runner` wakes it every minute only while work remains (`private.kick_doctor_load`); progress is in `private.doctor_load`. `doctor-load-monthly` starts a fresh load on the 22nd (CMS updates mid-month); rows from the previous load are removed when the new one finishes.
- **Tables:** `doctors`, `doctor_locations` (lat/lon filled from ZIP centers by a trigger), `facilities`, `doctor_facilities`, `doctor_networks`.
- **Search:** RPCs `doctors_search`, `doctor_filters`, `doctor_detail` (signed-in members only).
- **Insurance networks:** edge function `doctor-networks` looks a doctor up by NPI in Kaiser Permanente's and Humana's public provider directories (CMS-required Plan-Net FHIR APIs) when a member opens the doctor, and caches the answer for 30 days. Aetna, Anthem and UnitedHealthcare require a registered developer key even for their directories, so they aren't connected yet.
- **Migrations:** `doctors_directory`, `doctors_loader_jobs`, `doctors_loader_schedule`, `doctors_search_functions`, `doctor_locations_geo_trigger`.
- **Member reviews (Nov 29):** table `doctor_reviews` (one per member per doctor; rating `average` / `good` / `excellent`; optional comment up to 1,000 characters). A trigger sets the author's name from their profile and only lets admins hide reviews. Cards show the overall rating (`private.doctor_rating`). Members can report a review; reports appear in the forum's admin review queue (`open_reports`, kind `review`). Migration `doctor_reviews`.
- **Medicare patient survey and quality ratings (Nov 29):** loader jobs `group_survey` (CAHPS for MIPS group patient experience → `group_patient_survey`) and `quality_clinicians` (clinician MIPS measure star ratings for listed doctors → `doctor_quality`). Each finds the newest "PY ####" dataset by title when a monthly load starts. Shown in a doctor's details. Migration `doctor_quality_and_patient_survey`.
- **Google reviews (Nov 29):** edge function `doctor-google` (`supabase/functions/doctor-google`) fetches a doctor's Google rating and up to 5 reviews live from Places API (New) when a member opens the doctor. Only Google's place ID is stored (`private.doctor_google_place`), as Google's terms allow; ratings and reviews are never saved. Needs the edge function secret `GOOGLE_MAPS_KEY`; until it's set the section stays hidden. The privacy page links Google's Terms and Privacy Policy, as Google requires.

## Homes for sale (Nov 29)
"Homes for sale near you" button in the Open houses box. Edge function `home-listings` (`supabase/functions/home-listings`) calls RentCast `/v1/listings/sale` (10 miles around the member's ZIP, active listings, up to 200) and caches each area for 3 days in `private.home_listings_cache`. A monthly budget (`private.take_rentcast_request`, setting `rentcast_monthly_limit`, default 45 to stay inside the free plan's 50) stops calls when used up; old results keep showing. Needs the edge function secret `RENTCAST_API_KEY`. Migration `home_listings_rentcast`.

## Home services trades (Dec 2)
Home services pages (`page_type` `pro`) can name a trade: handyman, car repair, garage door & shutter repair, plumber, electrician, house cleaning or gardener. The trade is saved as `design.trade` (`handyman`, `car_repair`, `garage_shutter_repair`, `plumber`, `electrician`, `house_cleaning`, `gardener`); there's no database change.

- **Where:** `TRADES` in `public/assets/pagekit.js` holds each trade's label, icon, colors, starting sections, editor hints, suggested services and FAQ questions. To add a trade, add an entry there.
- **On the page:** the trade shows as the first chip under the name (e.g. "🚰 Plumber") and in the browser tab title. A pro page without a trade, or with an unknown one, looks exactly as before.
- **In My Page → Template:** Home services pages get a "Your trade" picker. Picking a trade only changes the label; it never changes or removes sections. "Add the … sections you don't have yet" adds the trade's missing sections before the contact form. "Start over with the … template" (with a confirmation) replaces everything with the trade's starting page.
- **Nothing is claimed for the member:** services start empty and the editor offers one-tap suggestions; text blocks and FAQ answers start empty, so they stay hidden until written; "if you offer it" sections (emergency call-outs, specialized cleaning, car repair opening hours) start switched off.

## Neighborhood Matcher prototype (Dec 17)

`/neighborhood-matcher.html` (not linked anywhere, `noindex`): a buyer enters a budget, targets for broadband,
owner-occupied homes and vacancy, and how much each counts; the page ranks California ZIP areas (ZCTAs) whose
median home value fits the budget.
- Files: `public/neighborhood-matcher.html`, `public/assets/matcher.js`, `public/assets/matcher.css`.
- Data: calls `public.match_neighborhoods()` in the **development** Supabase project `localconnect-dev`
  (`avdzjoolnxqqvpanwmck`), which reads the view `neighborhood_matcher_data` (U.S. Census ACS 2024). Town names
  come from that project's public `zip_zcta` table. Nothing here touches the live project.
- Uses the dev project's publishable key (safe in browser code). Never put a service-role key in the page.
- **On mylocalcircle.us it uses the live project** (`pipzvzxcfvsxyiwmqpyv`): the Worker sets `window.MATCHER_CONFIG` on
  mirror pages. The live copy (`public.neighborhood_matcher_data`, `public.match_neighborhoods()`, migrations
  `neighborhood_matcher_live` and `neighborhood_matcher_no_rounding`) has the same 68 test ZIP areas and returns
  results identical to the development function (checked Dec 19 on four searches). The opens in the portal's
  Open houses card ("Find your neighborhood"), credited to Riddhant.
- To point it at another project, set `window.MATCHER_CONFIG = { url, key }` before `matcher.js` loads, or change
  the two values at the top of `matcher.js`. That project needs `match_neighborhoods` callable by `anon`.

## Who can update the live site

- `main` is the live site: every commit on `main` is built by Cloudflare and goes to localconnect.site.
- A GitHub ruleset ("Live site: only Mandeep updates main") lets only the repository admin (m-handymatch)
  push to, delete or force-push `main`. Everyone else works in their own branch and opens a pull request;
  it goes live only when Mandeep merges it.

## Second copy: mylocalcircle.us (Mandeep only)

- A full second copy of the site, built from the `m-site` branch by its own Cloudflare Worker,
  `localconnect-m` (production branch `m-site`, deploy command `npx wrangler deploy --name localconnect-m`,
  custom domains `mylocalcircle.us` and `www.mylocalcircle.us`, which redirects to the bare domain).
  `main` and localconnect.site are not affected by anything pushed to `m-site`.
- It uses the **same database and accounts** as the live site, so anything saved there (pages, posts,
  sign-ups) is real and shows on localconnect.site too.
- Locked to `ADMIN_IPS` (or `LOCK_TO_IPS`) set on the `localconnect-m` Worker, including its workers.dev
  address; hidden from search engines (noindex + `robots.txt` disallow); no badge. No access logging there (no `LOG_KEY`). The code for this lives in
  `src/worker.js` (`MIRROR_DOMAIN`) and does nothing on the live Worker.
- The Supabase functions only answer pages on localconnect.site, so on the copy a small injected script sends
  every `functions/v1/<name>` call to `/__fn/<name>` on the copy, and the Worker relays it as localconnect.site.
  The live functions are unchanged.
- To bring a change from the copy to live: open a pull request from `m-site` into `main` and merge it.
- **Landing page, own brand (Dec 17, 2026):** on mylocalcircle.us there is no sign-up or sign-in, the name is
  "My Local Circle" / mylocalcircle.us and the colours are blue. The shared pages are not edited for this: the
  Worker (`rebrand()` / `markMirror()`) swaps the wording and logo paths and adds `public/assets/mlc/`
  (`blue.css` from `tools/bluecss.py`, `mlc.css`, `mlc.js`, blue logo images). localconnect.site never loads them,
  so merging `m-site` into `main` stays safe. Re-run `python3 tools/bluecss.py public/assets/style.css
  public/assets/plans.css public/assets/pagebuilder.css > public/assets/mlc/blue.css` after colour changes.
- **Home page panel (copy only):** Map tab = `public/assets/mlc/civmap.html` (hex map in the style of
  karpathy.ai/usaciv, drawn from `public/data/map/*.json`); Facts tab = ZIP facts from the public `map_*` tables
  plus a state section from `public/assets/mlc/states.json` (re-run `python3 tools/mlc_states.py` when the map
  data changes).

## Preview copies (one per person)

- Every branch other than `main` is built by Cloudflare into its own preview site:
  `https://<branch>-randhawa-vip.man-592.workers.dev` (e.g. Mandeep's `mandeep-preview` →
  https://mandeep-preview-randhawa-vip.man-592.workers.dev). Needs the `"previews": {}` block in `wrangler.jsonc`.
- Previews use the same real database and accounts as the live site, so anything posted there is real.
  Previews get no production variables or secrets, so visits there aren't logged.
- The edge functions with an origin allowlist (local-news, local-events, wellness-digest, health-news,
  garage-search) also accept `https://*-randhawa-vip.man-592.workers.dev`.
- To go live: open a pull request from your branch into `main`; only Mandeep can merge it (or push to `main`).

## 3D buildings for the top 100 metros (mylocalcircle.us)

The 3D map on mylocalcircle.us uses GlobalBuildingAtlas buildings (TUM, CC BY-NC 4.0, non-commercial)
inside the 100 largest U.S. metros and OpenStreetMap buildings elsewhere.

- `tools/gba/metros.json`: the metros, their map boxes and the 5x5-degree atlas tiles each needs.
- `tools/gba/build_metro.py <CBSA>`: makes one metro's PMTiles file (layer `b`, height in `h`).
- `.github/workflows/gba-metros.yml`: builds them on GitHub and uploads to the R2 bucket
  `mylocalcircle-maps` (served at https://tiles.mylocalcircle.us/gba/...). Push the `gba-build`
  branch to run it; metros already in R2 are skipped. `tools/gba/only.txt` limits a run to listed CBSAs.
  Needs secrets R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and variable R2_BUCKET.

## mylocalcircle.us: AI-summarized marker (standard)

Anything on mylocalcircle.us written or summarized by AI carries the same **"✨ AI summarized"** badge:
`aiBadge(title)` in `public/assets/mlc/portal.js`, styled by `.mlc-ai` in `portal.css` (purple-blue-red pill with a sparkle).
Put it at the top right of the panel or dialog that holds the AI text. First used on the Today's wellness panel (Dec 20, 2026).
