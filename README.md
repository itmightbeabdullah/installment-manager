# Installment Manager

A fresh, offline-first web app for a small installment business: customers
take items on installments, staff collect installments and give receipts,
admins approve staff entries. Built from scratch — no code, files or data
were reused from earlier prototypes.

**Stack:** plain HTML/CSS/JS only — no build step, no CDN. Static front end
on GitHub Pages + Google Sheets as the database via a Google Apps Script
bridge. Works offline as a PWA; entries made offline sync when back online.

## File structure

| File | What it does |
|---|---|
| `index.html` | The shell: phone top bar + ⋮ menu + login strip, laptop sidebar, `<div id="view">` where sections render. Loads scripts in order. |
| `css/app.css` | All styling. Red/green/white premium fintech look, smooth section transitions, phone vs laptop layouts. |
| `js/config.js` | **Single source of truth.** App name, section list + order, customer columns (34, exact sheet order), stock/expense/cash fields, markup options, roles/permissions, sheet tab names, Apps Script URL placeholder, EN + UR strings. Change things HERE. |
| `js/api.js` | **The only data layer.** No section talks to the Sheet directly. Reads/writes local storage, POSTs to the Apps Script bridge when configured + online, and keeps an offline outbox queue that syncs later. Holds approvals (apply/reject pending). |
| `js/app.js` | App shell: login/PIN session, first-admin setup, language, role gating, navigation builder, router, shared UI helpers (`form()`, `toast()`, `money()`). |
| `js/listsection.js` | One generic renderer for the simple admin tables (Stock, Expenses, Cash) so they don't repeat form/table code. |
| `js/dashboard.js` | Totals + next installments due (computed from the same customer records). |
| `js/customers.js` | Customer list/search/detail + add form rendered from `config.customerColumns`. Holds `summarize()` / `recompute()` — the derived-field math every section shares. |
| `js/calculator.js` | Home-screen calculator. `calc()` is a pure function: per-installment = (remaining + markup) / months. |
| `js/payments.js` | Collect installment + receipt (PENDING stamp for staff, CONFIRMED for admin) + WhatsApp share link. |
| `js/pending.js` | Pending Approvals (admin only): approve applies the entry live, reject removes it. |
| `js/stock.js` | Stock In/Out (admin only) + on-hand totals. Thin wrapper over `listsection.js`. |
| `js/expenses.js` | Expenses (admin only) + total. Thin wrapper over `listsection.js`. |
| `js/cash.js` | Cash/Accounts (admin only): totals by account and by holder. Thin wrapper over `listsection.js`. |
| `js/team.js` | Team & Roles (admin only): add staff, activate/deactivate, remove. |
| `js/settings.js` | **Language switch lives here.** Apps Script URL, sync now, data export/import, clear local data. |
| `manifest.json` | PWA manifest (name, colours, start page). |
| `sw.js` | Service worker — caches the app shell so it opens offline. Data is never cached here. |
| `icons/icon.svg` | App icon (local file, no CDN). |
| `apps-script/Code.gs` | Apps Script bridge: `doGet`/`doPost` with actions `read`, `append`, `update`, `listPending`, `approve`, `reject`, operating on the Customers / Stock / Expenses / Cash / Pending tabs. |

## How the pieces connect

```
index.html  →  config.js (truth)  →  app.js (router, login, roles)
                                     →  js/<section>.js (one module per section)
                                     →  api.js (ONLY data layer)
                                            ├─ localStorage (offline-first)
                                            └─ Apps Script bridge (Code.gs)
                                                   └─ Google Sheet tabs
```

- **Config → everything:** section order, labels, customer columns, roles
  and markup options are read from `config.js` at render time. The phone
  ⋮ menu and the laptop sidebar are both built from the same list.
- **Sections → api.js:** a section never touches `localStorage` or `fetch`
  itself. It calls `IM.api.read/append/update/approve/reject`.
- **Payments → Customers + Cash:** approving (or an admin collecting) a
  payment fills the customer's next empty Installment 1–12 column,
  recomputes the derived fields, and records the cash movement.
- **Staff → Pending:** staff writes never go live. They land in the
  `Pending` queue (tab in the Sheet, list in the app) until an admin
  approves them; balances do not change before that.

## Deploy (left for the deployment step — NOT done here)

1. **GitHub Pages:** push this folder's contents to the root of a **public**
   repo (e.g. `itmightbeabdullah/installment-manager`), then enable
   Pages (Settings → Pages → Deploy from branch `main`, folder `/`).
   The app will be live at `https://itmightbeabdullah.github.io/installment-manager/`.
2. **Apps Script:** in the Google account that owns the
   "Installment Manager — Database" spreadsheet, create an Apps Script
   project, paste `apps-script/Code.gs`, set `SPREADSHEET_ID`, deploy as a
   Web App (Execute as: Me, access: Anyone), and paste the `/exec` URL
   into the app's Settings → Apps Script URL (or `js/config.js`).
   Until then the app runs fully offline on the device's local storage.
3. **Sheet tabs:** the bridge creates the five tabs on first use
   (Customers, Stock, Expenses, Cash, Pending) with header rows.
   The Customers tab keeps the owner's exact 34 columns, preceded by one
   `ID` column (column A) so rows can be updated reliably.

## Changing things in future (the modular promise)

| Change you want | Edit this — and nothing else |
|---|---|
| Rename / reorder / add a section | `js/config.js` → `sections` |
| Rename / add / remove a customer field | `js/config.js` → `customerColumns` (form, table and sheet writer follow) |
| Change markup % options | `js/config.js` → `markupOptions` |
| Change who sees a section | `js/config.js` → `roles` |
| Change a label / translation | `js/config.js` → `i18n` |
| Change how data is stored / synced | `js/api.js` only |
| Change one screen's behaviour | that screen's `js/<section>.js` only |
| Change colours / layout | `css/app.css` only |

One small change = one small edit in one place. No section is ever
rewritten to change another.

## Security notes (from the owner's 14-point checklist)

- No API keys or secrets live in this code. The Apps Script URL is an
  endpoint, not a credential; the Sheet itself is shared with nobody.
- Staff can never reach Stock / Expenses / Cash — the role map in
  `config.js` hides those sections entirely, and the bridge only acts on
  what the front end sends for the signed-in role.
- PINs are stored locally on the device (this is a small-team tool, not a
  bank). Do not put customer data in a public repo — only the app's code
  goes to GitHub; all data lives in the private Sheet / local storage.
