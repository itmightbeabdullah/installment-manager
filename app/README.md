# Installment Manager — React rebuild (`app/`)

Vite 8.4 + React 19 + TypeScript + Astryx (`@astryxdesign/core` 0.7.17,
theme-neutral, StyleX) + react-router-dom 7 + vite-plugin-pwa 2.0.
This is the full rebuild of the Installment Manager (customers on
installments, receipts, stock in/out, expenses, cash/accounts, staff
approvals), replacing the plain-HTML app in the repo root. The root app
was not touched. The Google Sheet stays the database; the Apps Script
bridge (`../apps-script/Code.gs`, v3) stays the only server piece.

**Verification status (2026-12-01, this machine): `npm run build`
passes (tsc + vite, see below). No live-browser end-to-end test has
been run yet — see Known limitations.**

## Setup

Requires Node.js 20+ and npm 10 (verified here with Node v24.22.1 /
npm 10.9.4).

```bash
cd app
npm install     # installs React 19, Astryx, Vite 8, vite-plugin-pwa, …
npm run dev     # Vite dev server (hot reload)
npm run build   # tsc -b && vite build — must pass before any deploy
npm run preview # serves dist/ on http://localhost:4173 for a smoke test
npm run lint    # oxlint
```

### Scripts (`package.json`)

| Script          | What it does |
| --------------- | ------------ |
| `npm run dev`   | `vite` — dev server |
| `npm run build` | `tsc -b && vite build` — type-check, then production bundle into `dist/` |
| `npm run preview` | `vite preview` — serves the production build locally |
| `npm run lint`  | `oxlint` |

### Build result (verified 2026-12-01)

`npm run build` passes: `tsc -b` clean, then `vite build` transforms
3030 modules in ~3.6 s. Output in `dist/`:

- `dist/assets/index-DFCalifJ.js` — **1,555.93 kB (gzip 493.21 kB)**.
  Vite warns that this chunk is larger than 500 kB after minification.
  This is a known limitation (see below); it is a warning, not a failure.
- `dist/assets/index-BVIFcLy4.css` — 344.43 kB (gzip 52.81 kB).
- PWA: `dist/sw.js` + `dist/workbox-*.js`, 18 precached entries
  (1,977.44 KiB), `dist/manifest.webmanifest` (theme `#0B7A4B`).

Preview smoke test (same run): `npm run preview` + curl returned
**HTTP 200 for every route** — `/`, `/login`, `/customers`,
`/customers/123`, `/collect`, `/home`, `/approvals`, `/settings`,
`/stock`, `/cash` — each serving `index.html` (1,223 B, title
"Installment Manager"), i.e. the SPA fallback works. That only proves
the shell loads; it does not prove the screens render or the bridge
answers — no live browser was available for this check.

## Architecture

### Folders

- `src/config.ts` — single source of truth: bridge URL, `MAX_INSTALLMENTS
  = 12`, `MIN_PIN_LENGTH = 6`, markup options (20/25/30/35/40), the 34
  customer columns, the 10 sections, role → section lists. Change a
  label, field, role or markup option here only.
- `src/api/` — the only data layer. No screen talks to Google Sheets or
  `localStorage` directly.
  - `client.ts` — bridge protocol, local cache, outbox, pull sync,
    `recordPayment`, `approve`/`reject`, `clearLocalData`.
  - `types.ts` — `Customer`, `CashRow`, `PendingEntry`, `Session`,
    `BridgeResult` (incl. `triesLeft`, `mustChangePin`), `OutboxOp`.
  - `customers.ts` — pure math: `summarize`, `recompute`,
    `nextInstallmentSlot`, `calcInstallment`, `validTotalInstallments`.
  - `sanitize.ts` — formula-injection guard, phone-as-string,
    `clampMonths`.
- `src/auth/AuthContext.tsx` — login, legacy-PIN change step, logout,
  session-expiry handling. Route guards live in `src/App.tsx`.
- `src/i18n/` — `en.ts` + `ur.ts` dictionaries; `index.tsx` sets
  `document.documentElement.lang` and `.dir` (`en` → `ltr`,
  `ur` → `rtl`) and persists the language as `im_lang`.
- `src/theme.ts` — Astryx neutral theme with `--color-accent`
  `['#0B7A4B', '#34C77B']` (light / dark).
- `src/components/` — `SyncBadge`, `FieldForm` (config-driven),
  `Calculator`, `TabScreen`, `phone/` (ReceiptCard, SegmentProgress,
  StatusBadge, StickyCta, `dueDates.ts`), `web/` (CustomerDetailPane,
  StatusPill, `customerDue.ts`, hooks).
- `src/screens/web/` — Dashboard, Customers, Login, Approvals, Cash,
  Expenses, Stock, Team, Settings.
- `src/screens/phone/` — Home, Collect, CustomerDetail (also used by
  `/customers/:id`).
- `src/_reference/` — Astryx template notes (`templates.md`) + RTL
  notes (`rtl.md`).
- `public/` — `icon.svg`, `favicon.svg`, `icons.svg`.
- `index.html` — shell, `theme-color #0B7A4B`, Inter + Noto Nastaliq
  Urdu fonts.

### Routes (`src/App.tsx`)

All routes except `/login` sit behind `RequireAuth` (unauthenticated
→ `/login`; a legacy login with `mustChangePin` is also bounced to
`/login` until the new PIN is set). Admin-only routes sit behind
`RequireAdmin` (non-admin → `/`):

| Route | Screen | Who |
| ----- | ------ | --- |
| `/login` | Login (incl. first-admin setup + PIN change) | anyone |
| `/` | Dashboard (web) | all logged in |
| `/home` | Home (phone) | all logged in |
| `/customers`, `/customers/:id` | Customers / CustomerDetail | all logged in |
| `/collect`, `/collect/:customerId` | Collect (phone) | all logged in |
| `/approvals` | Approvals | admin only |
| `/cash`, `/expenses`, `/stock`, `/team` | Cash / Expenses / Stock / Team | admin only |
| `/settings` | Settings | all logged in |
| `*` | → `/` | — |

### API layer (`src/api/client.ts`)

- **Bridge:** every request is a `POST` of `{ action, …, token }` to
  `BRIDGE_URL` in `src/config.ts` (the live `/exec` URL). A bridge
  reply `{ ok:false, error:'auth' }` fires `im-session-expired` and
  `AuthContext` clears local data and bounces to login.
- **Offline-first cache:** reads come from the in-memory cache backed
  by `localStorage` key `im_data_v1` (all 5 tabs). `pullAll()` does a
  full read of all 5 tabs.
- **Sync / outbox:** every write applies locally **and** enqueues an
  op (`{ opId, op, tab, id, row }`) in `im_outbox_v1` — never
  fire-and-forget. `syncOutbox()` flushes ops in order: on success the
  op is dropped; on a transient failure the rest stay queued; an op
  the server rejects with `error:'forbidden'` is dropped (permanent
  rejection) so one bad op cannot block the queue; an `auth` failure
  stops the flush. `startSyncLoop()` runs `pullAll()` every 60 s while
  online and on the browser `online` event; `pullAll()` also flushes
  the outbox. `SyncBadge` (top bar + Settings) shows Synced /
  "N waiting to sync" / Offline / Not configured.
- **Sessions:** `im_session_v1` holds `{ user, token }` (30-day token
  issued by the bridge). `serverLogout()` tells the bridge to delete
  the token, then logout clears all local data (see below).

### Auth

`AuthContext.login(name, pin)` → bridge `login`. Success stores the
session; a legacy login returns `mustChangePin:true` — the session is
kept (its token is needed to call `updateUser`) but `isAuthed` stays
false and every route bounces to `/login` until `setNewPin()` saves a
new 6+ digit PIN (`/^\d{6,}$/`). A failed login returns `triesLeft`
when the server sends it, and the Login screen shows "Wrong PIN.
{N} tries left." (see the lockout gap in Known limitations).
`createFirstAdmin` only works while the Users tab is empty; after
that the bridge rejects it, so a stranger can never self-create an
admin. Login needs the internet and the bridge — the Login screen
shows a warning banner while offline.

### Roles

`config.ts` `ROLES`: admin sees all 10 sections; staff sees only
dashboard, customers, calculator, payments, settings. `App.tsx`
enforces this twice: `RequireAdmin` on the five admin routes, and nav
filtering — the "Money" group (Cash / Expenses / Stock / Team) and the
Approvals link (with pending-count badge) are only rendered for
admins, and the phone bottom tabs only show Cash for admins. Staff
writes go to Pending (see below); the server also enforces roles
(`ROLE_ALLOW` in `Code.gs`).

### Staff → Pending → admin approval

Staff can only collect payments and add customers, and neither goes
live immediately: `append(..., 'pending')` writes a `Pending` row
(`targetTab`, `payload`, `by`, `at`, `status:'pending'`) and enqueues
an `append` op to the Pending tab. The Approvals screen (admin only)
lists `getData().Pending` with a plain-language description
(customer + amount + installment no. for payments) and Approve /
Reject buttons wired to `api.approve(p.id)` / `api.reject(p.id)`.
`approve()` applies the entry locally via `applyPending()` (payment:
fills the next empty `instN` slot, recomputes, appends a Cash row)
and enqueues an `approve` op; `reject()` removes it and enqueues a
`reject` op. The server mirrors this in `approvePending`
(`Code.gs` lines 558–586) — **verified: yes, the server appends the
Cash row on payment approval** (`appendRow('Cash', { date, type:
'Received', amount, account, holder, note: 'Installment — …' })`,
lines 573–578), after `updateRow('Customers', …)` with the filled
slot and recomputed fields, and then deletes the Pending row. No
separate cash-append op is needed on approve.

### i18n / RTL

English + Urdu dictionaries (`src/i18n/en.ts`, `ur.ts`); the language
toggle is in the top bar and in Settings and on the Login screen.
Switching language sets `document.documentElement.dir` (`ur` → `rtl`)
and `lang`. App CSS (`src/index.css`) uses logical properties only
(`margin-inline`, `padding-inline`, `inset-inline-start`,
`border-inline-end`, `text-align: start`; grep finds zero physical
`margin-left` / `padding-left` / `left:` / `right:` in app CSS, 65
logical-property uses), and the Astryx core stylesheet is likewise
logical-properties only (338 uses, 0 physical — see
`src/_reference/rtl.md`). Urdu renders in Noto Nastaliq Urdu. A
visual RTL pass in a real browser is still owed (see Known
limitations).

### PWA

`vite-plugin-pwa` (`registerType: 'autoUpdate'`), manifest name
"Installment Manager", `theme_color #0B7A4B`, `display: standalone`,
`start_url: '/'`. The app shell (JS/CSS/HTML/SVG) is precached;
bridge POSTs are never cached (Workbox only caches GETs). Google
Fonts stylesheets/webfonts are cached `CacheFirst`. No `base` path is
set in `vite.config.ts` — the build assumes it is served from `/`.

## How each of the 8 bugs was fixed (and where)

1. **No server-side role checks** — `Code.gs`: `ROLE_ALLOW` allow-list
   (`canDo()`, enforced in `handle()` for every data action). Staff may
   read any tab except Users, append **only** to Pending, and update /
   approve / reject nothing; violations return
   `{ ok:false, error:'forbidden' }`. Client: `RequireAdmin` +
   nav filtering in `src/App.tsx`; `ROLES` in `src/config.ts`.
   Caveat: the server allow-list lets staff **read** Stock / Expenses /
   Cash (only writes are blocked) — hiding those tabs is client-side
   only. See Known limitations.
2. **4-digit plain-text PIN, no rate limit** — `Code.gs`: PINs are
   salted SHA-256 hashes (`salt$hex`, fresh UUID salt per PIN;
   `hashPin` / `verifyPin`); new PINs must match `/^\d{6,}$/`
   (`PIN_RE`, enforced in `addUser` / `updateUser` /
   `createFirstAdmin`). Login rate limit: 5 consecutive failures lock
   the account for 15 minutes (`MAX_LOGIN_FAILS = 5`,
   `LOCK_MS = 15 min`; locked login returns
   `{ ok:false, error:'locked', retryAfterSec:N }`, other failures
   return `triesLeft`; success clears the counter). Legacy plaintext
   PINs still log in once, are immediately re-hashed, and that login
   returns `mustChangePin:true`. Client: `AuthContext` (`mustChangePin`
   flow, `setNewPin` requires 6+ digits) and `Login.tsx`
   (PIN-change phase, `wrongPinTriesLeft` message). Gap: the locked
   state is not shown distinctly in the UI — see Known limitations.
   Server lockout behaviour was unit-tested 52/52 by the Code.gs
   agent (reported, not re-run here).
3. **Pull sync never runs** — `src/api/client.ts`: `pullAll()` (full
   read of all 5 tabs) runs on login (`AuthContext` effect), every
   60 s while online, and on the `online` event (`startSyncLoop()`),
   and `read()` refreshes a tab in the background when online.
4. **Admin payments never sync** — `src/api/client.ts`
   `recordPayment()`: an admin payment fills the slot and recomputes
   locally **and** enqueues both an `update` op (Customers row) and an
   `append` op (Cash row); `syncOutbox()` flushes them.
5. **Fire-and-forget writes** — `src/api/client.ts`: every write
   (`append` / `update` / `approve` / `reject` / `recordPayment`)
   applies locally and enqueues an outbox op with a unique `opId`;
   `syncOutbox()` flushes in order and keeps failed ops queued.
   Server: `appendRow` in `Code.gs` is idempotent — re-sending a row
   with an existing id returns `{ ok:true, id, duplicate:true }`
   without writing again.
6. **Plans over 12 installments break** — the data model has only
   `inst1`–`inst12`. `src/config.ts` `MAX_INSTALLMENTS = 12`;
   `src/api/sanitize.ts` `clampMonths()` (1–12);
   `src/api/customers.ts` `summarize` / `calcInstallment` /
   `nextInstallmentSlot` all clamp to 12; `validTotalInstallments()`
   (1–12) is enforced in the Customers add/edit submit
   (`src/screens/web/Customers.tsx`); the Calculator
   (`src/components/Calculator.tsx`) offers months 3/6/9/10/12 only
   and clamps typed values. Server: `approvePending` /
   `recomputeCustomer` in `Code.gs` also loop `inst1`–`inst12` only.
7. **No data clear on logout / unguarded dashboard and Settings** —
   `src/App.tsx` `RequireAuth` guards every route except `/login`
   (including Dashboard and Settings); `src/api/client.ts`
   `clearLocalData()` empties the in-memory cache and outbox and
   removes `im_data_v1`, `im_outbox_v1` and `im_session_v1` from
   `localStorage`. It runs on logout (`AuthContext.logout`, after a
   best-effort `serverLogout()`), on session expiry, and from
   Settings → Clear data (which calls `logout()`).
8. **Formula injection + phone/CNIC stored as numbers** —
   `src/api/sanitize.ts`: `sanitizeText()` strips control characters
   and prefixes a leading `'` to any value starting with `=`, `+`,
   `-` or `@`; `sanitizeRow()` applies it to every string in a row
   before storage/sending (`append` / `update` in `client.ts`).
   `asPhoneString()` keeps phone/CNIC as strings (never `Number()`).
   `Code.gs`: `rowValues()` applies the same `'` prefix server-side,
   and `setCustomerTextFormat()` sets the Customers phone/CNIC
   columns (`phone`, `cnic`, `g1Cnic`, `g1Phone`, `g2Phone`) to text
   format (`'@'`) after every append/update, so leading zeros survive.

## What Abdullah must still do

Nothing in this repo has been deployed, and no live-browser test has
been run. Two things need Abdullah in the browser; the steps below
are taken from `../apps-script/DEPLOY.md` (v3) — read that file too.

### 1. Redeploy the Apps Script bridge to v3 (about 5 minutes)

Do this in the Google account that owns the **"Installment Manager —
Database"** spreadsheet. **Do not create a new deployment** — a new
deployment issues a new `/exec` URL and the app would stop reaching
the bridge.

1. Open <https://script.google.com> and open the existing project
   **"Installment Manager — Bridge"** (the one that owns the live
   `/exec` URL). Do not click **New project**.
2. Open `Code.gs`, select all, delete, and paste in the full contents
   of `apps-script/Code.gs` from this repo. `SPREADSHEET_ID` inside
   it is already set — do not change it.
3. **Save** (Ctrl+S). Fix any syntax error the editor flags.
4. Top right: **Deploy → Manage deployments** → pencil/edit icon on
   the existing Web app deployment → **Version: New version** →
   **Deploy**. Confirm it still reads: **Web app**, **Execute as:
   Me**, **Who has access: Anyone**.
5. Copy the **Web app URL** shown and verify it is **unchanged** — it
   must still be exactly the URL in `src/config.ts` (`BRIDGE_URL`).
   If it is different, stop: a new deployment was created by mistake.
   Re-do step 4 on the original deployment.
6. Test in the browser address bar:
   - `<web-app-url>?action=hasUsers` → expected
     `{"ok":true,"hasUsers":true}`.
   - `<web-app-url>?action=read&tab=Customers` without a token →
     expected `{"ok":false,"error":"auth"}`.
   - `<web-app-url>?action=loginUsers` → expected
     `{"ok":true,"users":[...]}` (names only, no PINs).

No app change is needed for the bridge redeploy: `BRIDGE_URL` in
`src/config.ts` already points at that URL.

### 2. Log in and choose a new 6-digit PIN

1. **Log in with the existing PIN** (the same one as before — it
   still works for this one login). The bridge verifies the old
   plaintext PIN, immediately re-hashes it, and returns
   `mustChangePin:true`.
2. **The app will immediately ask for a new 6-digit PIN.** Pick a new
   PIN of 6 or more digits (digits only) and save it. The old PIN
   stops working after the change and no longer exists anywhere in
   the Sheet.
3. **Staff users:** any staff account still on a 4-digit PIN behaves
   the same way — its first login after redeploy asks for a new 6+
   digit PIN. If a staff member cannot log in to do that, the admin
   resets their PIN to a new 6+ digit PIN from the **Team screen**
   (`updateUser` rejects anything shorter than 6 digits). Tell the
   staff member the new PIN in person — never send it in a message
   that can be forwarded.
4. Do **not** type a new PIN directly into the Sheet: the PIN column
   must hold the `salt$hex` hash the bridge creates.
5. Do **not** test the lockout on the admin account — 5 wrong PINs in
   a row locks it for 15 minutes (it clears by itself; there is no
   manual unlock). Test lockout only on a throwaway staff account.

### 3. Going live (not done yet)

The React app in `app/` has not been published anywhere. The live
site still serves the old plain-HTML app from the repo root. How
`app/dist/` goes live (replace the root app, or serve under a
sub-path — which would also need a `base` in `vite.config.ts`, since
the build currently assumes `/`) is a decision for Abdullah before
any deploy is attempted.

## Short test plan

Run these in a real browser against the deployed bridge (after the
v3 redeploy above). Do not test the lockout on the admin account.

### A. Login

1. Open the app → Login screen appears (no dashboard data visible
   before login).
2. Wrong PIN → "Wrong PIN. {n} tries left." (5th consecutive failure
   locks the account for 15 minutes — expect the generic message for
   now, see Known limitations).
3. Correct PIN (first login after redeploy) → app asks for a new
   6-digit PIN → set it → dashboard loads, user chip shows name/role.
4. New PIN logs in; old PIN no longer works.
5. Logout → back to Login, and no customer data remains on the device
   (local storage keys `im_data_v1`, `im_outbox_v1`, `im_session_v1`
   are gone).

### B. Collect offline, then sync

1. Log in as admin. Go offline (airplane mode / devtools offline).
2. Collect → pick a customer, enter an amount, submit. A receipt
   appears and the SyncBadge shows "N waiting to sync" / Offline.
3. Go back online → the badge clears to Synced within ~60 s (or use
   Settings → Sync now). Check the Sheet: the customer's next
   installment slot is filled and a Cash "Received" row exists.
4. Repeat as staff: the payment must **not** appear in the customer
   or Cash — it appears in Approvals (admin) as Pending. Admin
   approves → slot fills **and** the Cash row appears (server
   `approvePending` does both). Admin rejects → the entry disappears
   and nothing is written.

### C. Role restrictions

1. Log in as staff: the side nav shows only Dashboard / Customers /
   Collect + Settings; there is no Approvals, Cash, Expenses, Stock
   or Team link, and the phone bottom tabs show no Cash tab.
2. Staff typing `/cash`, `/stock`, `/expenses`, `/team` or
   `/approvals` directly is bounced to `/`.
3. Staff can collect payments and add customers (both land in
   Pending), and cannot approve anything.
4. Calculator: price 100,000, advance 50,000, markup 20%, 10 months
   → Rs 6,000/month; months above 12 are refused/capped, and a plan
   with more than 12 installments is rejected on the Customers form.

## Known limitations

- **No live-browser end-to-end test yet.** The build passes and the
  preview serves every route with HTTP 200, but no test has clicked
  through login, collect, approvals or sync in a real browser, and
  the bridge has not been exercised from this app. The test plan
  above is still to be run.
- **Visual RTL / dark-mode pass still owed.** RTL and dark mode were
  checked statically only (logical-properties CSS, `dir` switching,
  theme tokens). Nobody has looked at the login screen, Customers
  table or bottom tabs in Urdu/RTL or in dark mode in a real browser.
  Hardcoded light-only colours remain outside the mandated status-pill
  palette: the Login brand strip uses white text on the accent, and
  `--im-accent` is a fixed `#0b7a4b` that does not switch in dark mode.
- **Locked-account message is not surfaced.** The server returns
  `{ ok:false, error:'locked', retryAfterSec:N }` after 5 failed
  logins, but `AuthContext.LoginResult` has no `locked` /
  `retryAfterSec` field and `Login.tsx` falls back to the generic
  "Wrong name or PIN. Try again." A locked user gets no "locked for
  N minutes" message or countdown. Small fix, still to do.
- **Staff can read the money tabs server-side.** `ROLE_ALLOW` lets
  staff read Stock / Expenses / Cash (only append/update/approve/
  reject are blocked). The app hides those tabs from staff, but a
  staff token used directly against the bridge could still read them.
  If staff must not see that data at all, the server read list needs
  tightening.
- **Due dates are derived, not stored.** There is no due-date column
  in the Sheet: installment N is due on `purchaseDate + N months`
  (`src/components/phone/dueDates.ts`, `src/components/web/customerDue.ts`,
  month-end clamped, e.g. Jan 31 + 1 month → Feb 28). If the business
  ever uses non-monthly due dates, the model must change.
- **Dashboard "Collected" is Cash-based.** The main Collected tile
  sums Cash rows of type "Received" for the selected period (this /
  last month / this year); the lifetime total paid (sum of all
  `instN` values) is shown only as a smaller sub-line. The two
  numbers can differ if Cash rows are edited or missing.
- **No "Order Detail" template.** The command's template list had no
  template literally called "Order Detail"; the closest Astryx
  template, `detail-page`, was used for CustomerDetail instead (see
  `src/_reference/templates.md`).
- **Chunk-size warning.** The production bundle's main chunk is
  **1,555.93 kB** (gzip 493.21 kB) — Vite warns it exceeds 500 kB.
  (An earlier scaffold-only build was ~736 kB; it grew as the screens
  landed.) It still builds and serves, but code-splitting with
  dynamic `import()` is the follow-up if load time matters.
- **First-run admin setup** (`createFirstAdmin`) still exists for a
  brand-new install (empty Users tab) and requires a 6+ digit PIN;
  it is rejected once any user exists.
