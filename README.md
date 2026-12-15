# sol1o — Оюутны амьдралын талбай

Production: https://sol1o.me
Cloudflare Pages: `campusloop` (`campusloop-30j.pages.dev`)
Source of truth: `main` in `baagii0705/Campusloop`.

The same Mongolian student marketplace runs on the web and in the Capacitor iOS/Android wrapper. Appwrite provides accounts, listings, Wanted, Community and files. The existing Cloudflare D1 binding `SPONSOR_DB` stores sponsor applications, student deals, clubs and events. Chat is no longer part of the product.

## Development

Use Node.js 24 for local preview and the complete SQLite integration suite. The production build also supports Node.js 20+.

```bash
npm ci
npm test
npm run build
npm run dev
```

`npm run dev` serves the generated `dist/`, uses an in-memory SQLite database for the D1 APIs, and uses the same public Appwrite listing reads as production. It never writes new offers, clubs or events to production. `/?demo=1#societies` adds clearly marked sample clubs/events to that local database for browser QA. These samples are not bundled into the website or deployed database.

## Main files

| File | Purpose |
| --- | --- |
| `index.html` | Marketplace, accounts, Wanted and Community UI/logic |
| `board.css` | Shared base, forms, supporting screens and marketplace identity |
| `usability.js` | Shared feature menu, creation chooser, help and listing action forms |
| `feature-loader.js` | On-demand school, club/event, sponsor application and admin screens |
| `admin-dashboard.js`, `admin-dashboard.css`, `admin-model.js` | Unified admin navigation, filters, moderation, confirmation dialogs and state rules |
| `sponsor-application.js` | Public advertising request form and pricing |
| `vip.js` | Public VIP labels and owner promotion requests |
| `campus-hub.js`, `campus-hub.css` | Unified school board and student deals |
| `societies.js`, `societies.css` | Club directory, event agenda, bookmarks, submissions and moderation |
| `societies-data.js`, `event-calendar.js` | Server-side validation, public queries and calendar serialization |
| `functions/api/` | Cloudflare Pages API handlers |
| `migrations/` | Additive D1 schemas; apply before deploying handlers that use new tables |
| `scripts/build-mobile.mjs` | Minified, hashed web build and offline shell |
| `scripts/appwrite-browser.mjs` | Only the pinned Appwrite SDK services used by this app |
| `tests/` | Regression, authorization, SQL integration and build checks |
| `sw.js`, `manifest.webmanifest`, `solio-icon.svg` | PWA installation and public shell caching |
| `capacitor.config.json`, `README-MOBILE.md` | Native wrapper and build instructions |

Cloudflare build command: `npm run build`; output: `dist`. The GitHub integration publishes changes to `main`. The build bundles Appwrite locally, preserves its BSD license, minifies JS/CSS, and uses immutable content-hashed asset URLs. Inline-handler function names remain stable. Secondary screens and upload helpers are loaded on demand. The service worker caches public static assets and never intercepts account/API responses.

## Clubs, events and student deals

- Keep useful tests in **one test suite** under `tests/`; add new regression checks there.
- Don't commit `dist/`, `node_modules/`, generated Android/iOS projects, logs, or local environment/secrets.
- Keep `index.html`, the service worker, manifest, icon, mobile build script and Capacitor configuration because they are used for production or native app builds.
- Remove files only after verifying that no build command, import, workflow or documented process depends on them.

## Cloudflare Pages deployment

The website is a static Cloudflare Pages deployment. It does not contain a
Cloudflare Worker or a `wrangler.toml` configuration.

Configure the existing Pages project with production branch `main`, build
command `npm run build`, output directory `dist`, and Node.js 20. Connect the
existing `sol1o.me` custom domain only after verifying it is already attached.
Cloudflare's native Git integration should use the `baagii0705/Campusloop`
repository.

The browser only uses public Appwrite identifiers already present in the client
configuration. Do not add Appwrite API keys, Cloudflare API tokens, or other
secrets to the repository. Store future server-side secrets as encrypted
Cloudflare Pages environment variables separately for Preview and Production.

Apply `migrations/000-sponsors.sql` (the retained existing baseline), `migrations/001-student-deals.sql`, `migrations/002-clubs-events.sql` and `migrations/004-club-images.sql` to the existing D1 binding. They are additive and preserve all sponsor tables, clubs, events and Appwrite data.

Signed-in users submit clubs or independent events. A club-linked event must belong to the verified club owner (or an admin), and the club must already be published. Submissions stay pending until an Appwrite admin-label account approves them. Owners can withdraw a club or cancel an event in «Миний хүсэлтүүд»; admins can reject, publish or close them. Closing a club also hides its linked events from public reads. Private owner IDs/review notes are excluded from public feeds. New club/event submissions have a per-owner daily limit.

Event dates are stored as UTC and displayed in Ulaanbaatar time. Only public events have downloadable calendars. Bookmarks are device-local, not server subscriptions or attendance confirmations. External registration/join links open the organizer’s own page; this site does not process event payments.

Student deal and sponsor applications have independent approval workflows. The canonical advertising prices are in `sponsor-pricing.js`, validated by the server. New campaigns use D1 (`sponsor_requests`, `sponsor_campaigns`, `sponsor_events`). Existing Appwrite `sponsored_ads` remain readable and manageable in the legacy section; no new collection is required. The obsolete Appwrite-only setup document has been removed.

## Image loading

`image-upload.mjs` resizes large JPEG/PNG uploads to at most 1600 pixels before uploading, retaining originals if conversion fails. Offscreen listing images wait until they approach the viewport. Five verified existing 960-pixel WebP variants are used for cards; detail views still use original files. A missing variant falls back to the stored original. No paid image transformation service is required.

## Repository cleanup

The old `ui.css` has been consolidated into `board.css`, with unused legacy catalog/advertising selectors removed. Dead chat insertion branches and the unreachable Smart Match screen are removed. The build no longer publishes duplicate unhashed JS/CSS copies.

Keep the API handlers, migrations, tests, build/preview scripts, Capacitor config and both workflows. `node_modules/`, `dist/`, native generated projects, credentials and logs stay out of Git. Files that are used only for development or mobile builds are still necessary source files.

## Navigation and usability

Mobile navigation includes listings, schools, new listing, the menu, and the profile. The menu contains Community, Wanted, global search, and a chooser for other kinds of posts. Authentication resumes only the requested UI after a successful login; closing the dialog cancels that intent and never submits content automatically.

Listing details retain the underlying search or feature page. Offers, reports and owner status changes use labelled Mongolian forms. Public search states when its results cover only the loaded listing pages and passes the query to Wanted, Community or clubs/events on request. Feature bundles remain lazy loaded.

## Administration

Open «Удирдлага» with an Appwrite `admin`-label account. Overview shows exact pending totals from a single authenticated D1 summary endpoint. Each category loads only when opened: VIP, listings, reports, clubs/events, deals, business campaigns, or legacy banners. Search and status filters operate on the loaded rows; Appwrite lists load 50 at a time with cursor pagination. D1 categories show up to 100 rows per source. Pending requests appear first. Dates shown in the lists use Ulaanbaatar time; date inputs use the administrator browser’s local time.

Approvals, rejections, pauses and deletion use a labelled review dialog and block duplicate submits. Closing the dashboard or changing accounts discards its private DOM and in-memory data. Server-side Appwrite JWT checks and existing collection permissions remain authoritative. Reports have no status column: the UI lists received reports without pretending they are resolved or unresolved. Moderation can open older listings by ID.

Apply `migrations/003-vip.sql` for timed VIP requests. Public badges appear only while approved and unexpired. Existing VIP requests, accounts, images and ads are retained. The old appended administration blocks and their unused styles have been removed; only the on-demand dashboard owns moderation UI.


## School pages and saved searches

School URLs use the school directory in `schools-data.js`. For example, `/schools/must`
and `/schools/num?tab=event` can be opened directly. The homepage uses the school in
the signed-in user's Appwrite `seller_profiles` document. Visiting a school page
uses the school in the URL. Club and event tabs read approved content from the
existing societies API.

Apply [005-saved-searches.sql](migrations/005-saved-searches.sql) to the D1
database bound as `SPONSOR_DB` before merging to the production branch. It adds
three tables and two indexes. No Appwrite schema change or API key is needed.
The API verifies the user's existing Appwrite JWT and uses Appwrite's anonymous
document permissions to check publication. The existing profile inbox displays
saved-search matches, and the database keeps one record per user and listing.
The open app checks for matches every minute and on returning to the tab.
The inbox also catches up with public listings when a publish request was missed.


## Smart listing search and moderation

Marketplace and global listing search now recognize selected Mongolian/Latin/English product and school aliases, natural-language maximum prices (e.g. `laptop 500k доош`, `ном үнэгүй`), and rank title matches within loaded pages. The API and direct Appwrite SDK fallback apply the same filters. Existing VIP ordering and explicit price sorts remain intact. This is rule-based search, not vector/embedding search; saved search alerts retain their existing matching behavior.

Listing creation warns about selected risky text patterns. The admin listing screen shows these signals and has an AI review button. Review is advisory and never automatically deletes or blocks listings; client-side warnings are not an enforcement boundary. The endpoint verifies the existing Appwrite admin label and only reads a public listing by ID. Configure `NVIDIA_API_KEY` as a Cloudflare Pages server-side secret and `NVIDIA_MODEL` as the model identifier enabled for your NVIDIA API account. The model receives only selected listing text fields with basic contact/link redaction; redact is best-effort, not a guarantee of removing all personal information. Confirm provider data handling and update the marketplace privacy notice before enabling the external API. No key/model or a provider error uses clearly labelled local rules. Do not add secrets to Git or client HTML. Monitor provider quota; AI is only invoked when an authenticated admin clicks review.

Run `node --test tests/smart-listings.test.mjs` and `npm run validate` before deployment. Verify Appwrite price and contains queries and admin JWT authorization in a preview deployment.
