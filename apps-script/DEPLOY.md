# Deploy the Apps Script bridge — v3 (one-time, browser step)

The bridge (`Code.gs`) cannot be deployed from the command line — the
Google Workspace CLI on this machine does not expose the Apps Script API,
and there is no Apps Script connector. Deploy it in the browser, in the
Google account that owns the **"Installment Manager — Database"**
spreadsheet (spreadsheet ID `1OCZ0RJqhuAOwZwRgWrqvo1yYuWnkg1OBXBAVIVraqh0`).
Takes about 5 minutes. **Do not deploy anything else while doing this —
only replace `Code.gs` in the existing project (steps below).**

Live web app URL (must stay unchanged after this redeploy):

`https://script.google.com/macros/s/AKfycbwSFDs8m-0PM9hUDLtkGl-Flgdzy2aufdN5P44Goi2lW6Kktm3inaHXtDc66yqb-vk2/exec`

## What changed in v3

- **Role allow-list:** staff may read any tab except Users, append ONLY
  to Pending, and update / approve / reject nothing. Admin may do
  everything. A staff call outside that list is rejected server-side
  with `{ ok:false, error:'forbidden' }` — including a staff `append`
  straight to Customers (staff writes must go through Pending).
- **PINs are salted SHA-256 hashes** (`salt$hex` in the PIN column, no
  schema change). New PINs must be 6+ digits. See **PIN migration**
  below — the admin's first login after redeploy triggers it.
- **Login rate limit:** 5 consecutive failed logins lock that account
  for 15 minutes (`{ ok:false, error:'locked', retryAfterSec:N }`);
  other failed logins return `triesLeft`. A successful login resets it.
- **Idempotent append:** re-sending a row with an id that already
  exists returns `{ ok:true, id, duplicate:true }` and writes nothing.
- **Formula injection blocked:** text starting with `=`, `+`, `-` or
  `@` is stored with a leading `'` so it can never run as a formula.
- **Phone/CNIC kept as text:** the Customers phone/CNIC columns are
  set to text format (`@`) after each write, so leading zeros survive.

Everything else is unchanged: all action names and response shapes,
30-day session tokens, the script lock, `hasUsers` / `loginUsers` /
`createFirstAdmin` (only while Users is empty) / `listUsers` /
`addUser` / `updateUser` / `removeUser` / `logout`, `read` / `append` /
`update` / `listPending` / `approve` / `reject`, `recomputeCustomer`.

## Redeploy steps (v3 — new version of the SAME deployment)

Do **not** create a brand-new deployment for v3: a new deployment
issues a new `/exec` URL and the live app (which has the URL in
`js/config.js`) would stop reaching the bridge. A **new version** of
the existing deployment keeps the URL exactly the same.

1. Open <https://script.google.com> and open the existing project
   **"Installment Manager — Bridge"** (the one that owns the live
   `/exec` URL above). Do not click **New project**.
2. In the editor, open `Code.gs`, select all of its contents, delete
   them, and paste in the full contents of `apps-script/Code.gs` from
   this repo. `SPREADSHEET_ID` inside it is already set — do not
   change it.
3. **Save** (Ctrl+S). Fix any syntax error the editor flags before
   moving on.
4. Top right: **Deploy → Manage deployments** → click the pencil/edit
   icon on the existing Web app deployment → **Version: New version**
   → **Deploy**. Confirm the deployment settings still read:
   - **Web app**
   - **Execute as: Me** (the sheet owner)
   - **Who has access: Anyone**
5. Copy the **Web app URL** shown after deploying and verify it is
   **unchanged** — it must still be exactly the URL at the top of
   this file. If it is different, stop: a new deployment was created
   by mistake. Do not update the app yet; re-do step 4 on the original
   deployment instead (see "If the URL ever changes" below).
6. Test it in the browser address bar (paste the URL, add the query):
   - `<web-app-url>?action=hasUsers` → expected
     `{"ok":true,"hasUsers":true}`.
   - `<web-app-url>?action=read&tab=Customers` without a token →
     expected `{"ok":false,"error":"auth"}`.
   - `<web-app-url>?action=loginUsers` → expected
     `{"ok":true,"users":[...]}` (names only, no PINs).
7. No app change is needed: `apiEndpoint` in `js/config.js` already
   points at this URL, and GitHub Pages needs no redeploy for a
   bridge-only change.

### If a fresh deployment is ever needed (only if the old one was deleted)

Only in that case: **Deploy → New deployment** → click the gear/type
icon → **Web app**. Set Description `Installment Manager bridge v3`,
**Execute as: Me**, **Who has access: Anyone**, click **Deploy**,
authorize the script if asked (review permissions and allow; if an
"unverified app" warning appears, click **Advanced → Go to
Installment Manager — Bridge (unsafe)** — this is our own script, not
a third party), then copy the new **Web app URL** and update the one
`apiEndpoint` value in `js/config.js` (or Settings) and push to
GitHub — the URL will be different, so this path must never be used
for a routine v3 redeploy.

## PIN migration (read this before logging in after redeploy)

The current PINs in the Users tab are 4-digit plaintext. v3 stores
PINs only as salted SHA-256 hashes, and new PINs must be 6+ digits.
Migration happens automatically on login — no Sheet editing by hand:

1. **Abdullah (admin) logs in with his existing PIN** (the same PIN
   as before — it still works for this one login). The bridge verifies
   the old plaintext PIN, immediately re-hashes it and stores the
   salted hash, and returns `mustChangePin:true` in the login
   response.
2. **The app will immediately ask him to choose a new 6-digit PIN.**
   He must pick a new PIN of 6 or more digits (digits only) and save
   it. That change goes through `updateUser`, which hashes the new
   PIN before storing it.
3. **His old PIN stops working after the change.** From then on only
   the new 6-digit PIN logs in. The old PIN is never usable again,
   and it no longer exists anywhere in the Sheet (only its salted
   hash of the new PIN is stored).
4. **Staff users:** any staff account still on a 4-digit PIN behaves
   the same way — its first login after redeploy returns
   `mustChangePin:true` and it must choose a new 6+ digit PIN. If a
   staff member cannot log in to do that, the admin resets their PIN
   to a new 6+ digit PIN via the **Team screen** (`updateUser` in the
   bridge; it rejects anything shorter than 6 digits with
   `{ ok:false, error:'invalid pin' }`). Tell the staff member the new
   PIN in person — never send it in a message that can be forwarded.
5. **New users** created from the Team screen must also use a 6+
   digit PIN (`addUser` rejects shorter PINs the same way). The very
   first admin on a brand-new install (`createFirstAdmin`) also
   requires 6+ digits.

Do **not** type a new PIN directly into the Sheet: the PIN column must
hold the `salt$hex` hash the bridge creates. A plaintext PIN typed
into the Sheet would be treated as a legacy PIN and migrated on its
next login, but it would sit readable in the Sheet until then.

## Lockouts (rate limit)

- After **5 consecutive failed logins** an account is locked for
  **15 minutes**. While locked, login returns
  `{ ok:false, error:'locked', retryAfterSec:N }` (N counts down to
  the unlock). Any other failed login returns
  `{ ok:false, error:'invalid login', triesLeft:N }`.
- The lock clears by itself after 15 minutes, and a successful login
  resets the counter to zero. There is no manual unlock step — just
  wait, then log in with the correct PIN.
- **Do not test the lockout on the admin account** (5 wrong PINs in a
  row will lock Abdullah out for 15 minutes). If the lockout must be
  tested, use a throwaway staff account.
- A wrong name (no such user) returns a plain
  `{ ok:false, error:'invalid login' }` with no `triesLeft`, so an
  attacker cannot tell whether a name exists.

## What the bridge does

One script, one generic handler (`handle()` in `Code.gs`): every request
is `{ action, tab?, id?, row?, token? }`. Data actions: `read`, `append`, `update`,
`listPending`, `approve`, `reject`. Login actions: `hasUsers`, `login`,
`createFirstAdmin` (only while the Users tab is empty), `loginUsers`,
`listUsers`, `addUser`, `updateUser`, `removeUser`, `logout`. `COLUMNS` at the top maps each of
the 6 tabs (Customers / Stock / Expenses / Cash / Pending / Users) to its sheet
headers — the Customers map is ID + the owner's exact 34 columns, in
order, matching the sheet headers already in place. No per-tab code is
duplicated. Writes are guarded by a script lock so two phones cannot
clobber the same row. Sessions are 30-day tokens kept in Script Properties;
PINs are salted SHA-256 hashes compared server-side and never returned to the app.
Staff approvals go through `approve`, which fills
the next empty Installment column, recomputes the derived fields, records
the Cash movement, and deletes the Pending row — mirroring `js/api.js`.

## Updating the bridge (v2 — server-side login, kept for history)

`Code.gs` v2 added login: the `Users` tab holds accounts, `login`
checks the PIN server-side and returns a 30-day session token, and every
data action (`read`, `append`, `update`, `approve`, `reject`) requires a
valid token. It was deployed the same way as v3 above: replace `Code.gs`
in the existing project, **Deploy → Manage deployments → Version: New
version → Deploy**, URL unchanged. v3 follows the identical pattern.

## If the URL ever changes

Deploying a **new version** of the same deployment keeps the same
`/exec` URL — only the URL changes if a brand-new deployment is created.
If it changes, update the one `apiEndpoint` value in `js/config.js`
(or Settings); nothing else in the app needs to touch.
