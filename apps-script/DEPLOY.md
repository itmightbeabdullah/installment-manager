# Deploy the Apps Script bridge (one-time, browser step)

The bridge (`Code.gs`) cannot be deployed from the command line — the
Google Workspace CLI on this machine does not expose the Apps Script API,
and there is no Apps Script connector. Deploy it once in the browser, in
the Google account that owns the **"Installment Manager — Database"**
spreadsheet (spreadsheet ID `1OCZ0RJqhuAOwZwRgWrqvo1yYuWnkg1OBXBAVIVraqh0`).
Takes about 5 minutes.

## Steps

1. Open <https://script.google.com> and click **New project**.
2. Rename the project (top left) to `Installment Manager — Bridge`.
3. In the editor, select all of the default `Code.gs` content, delete it,
   and paste in the full contents of `apps-script/Code.gs` from this repo.
   `SPREADSHEET_ID` inside it is already set — do not change it.
4. Show the manifest: left sidebar **Project Settings** (gear icon) →
   tick **"Show 'appsscript.json' manifest file in editor"**. Back in the
   editor, open `appsscript.json`, replace its contents with
   `apps-script/appsscript.json` from this repo (it sets the web app to
   run as the owner and allow anyone with the link to call it).
5. **Save** (Ctrl+S). Fix any syntax error the editor flags before moving on.
6. Top right: **Deploy → New deployment** → click the gear/type icon →
   **Web app**. Set:
   - Description: `Installment Manager bridge v1`
   - **Execute as: Me** (the sheet owner)
   - **Who has access: Anyone**
   - Click **Deploy**.
7. Google will ask to authorize the script (it needs spreadsheet access).
   Review permissions and allow. If an "unverified app" warning appears,
   click **Advanced → Go to Installment Manager — Bridge (unsafe)** —
   this is our own script, not a third party.
8. Copy the **Web app URL** — it looks like
   `https://script.google.com/macros/s/AKfy.../exec`.
9. Test it in the browser address bar (paste the URL, add the query):
   `<web-app-url>?action=read&tab=Customers`
   Expected: `{"ok":true,"tab":"Customers","rows":[]}` (empty until data
   is added). If you see that JSON, the bridge is live.
10. Wire the app: paste the Web app URL into the app's **Settings →
    Apps Script URL** field (stored on the device), or set
    `apiEndpoint` in `js/config.js` (line ~18) so every device gets it,
    then commit and push to GitHub (Pages redeploys automatically).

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
PINs are compared server-side and never returned to the app. Staff approvals go through `approve`, which fills
the next empty Installment column, recomputes the derived fields, records
the Cash movement, and deletes the Pending row — mirroring `js/api.js`.

## Updating the bridge (v2 — server-side login)

`Code.gs` now also handles login: the `Users` tab holds accounts, `login`
checks the PIN server-side and returns a 30-day session token, and every
data action (`read`, `append`, `update`, `approve`, `reject`) requires a
valid token. To update a live deployment, do NOT create a new deployment
(the URL would change). Instead:

1. Open the existing project at <https://script.google.com> (project
   "Installment Manager — Bridge").
2. Replace `Code.gs` with the new contents from `apps-script/Code.gs`.
3. **Deploy → Manage deployments** → click the pencil/edit icon on the
   Web app deployment → **Version: New version** → **Deploy**. The
   `/exec` URL stays exactly the same.
4. Test in the browser address bar:
   `<web-app-url>?action=hasUsers` → expected `{"ok":true,"hasUsers":true}`.
   And `<web-app-url>?action=read&tab=Customers` without a token →
   expected `{"ok":false,"error":"auth"}`.

## If the URL ever changes

Deploying a **new version** of the same deployment keeps the same
`/exec` URL — only the URL changes if a brand-new deployment is created.
If it changes, update the one `apiEndpoint` value in `js/config.js`
(or Settings); nothing else in the app needs to touch.
