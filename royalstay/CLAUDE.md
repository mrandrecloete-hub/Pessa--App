# RoyalStay Hospitality ("Run your whole property from one app")

Vanilla HTML/CSS/JS PWA for lodges, guest houses, hotels, restaurants and bars (Namibia). It runs like Pesa: static files on free hosting (GitHub Pages), each property's data saved on its own devices, and optional sync through the property's own Supabase project. There is no app server and no dependency on Render or any host that has to stay awake. The page is `index.html`; ALL app code is in `app.js` (loaded as `app.js?v=VERSION`). Word lists are `lang_af.js` and `lang_de.js`. Also `sw.js`, `manifest.json`, `version.json`, `docs/`, `tools/`, `tests/`.

Origin: built from the Pesa retail engine (version 2026.10.206) with its hospitality layer restored. The separate server version (NestJS and Postgres) lives in the private repository Hospitality-Intelligence-. This app is hospitality only: there is no choice of business type.

## Rules
- Improve only; do not remove working features. No dashes in app wording.
- Be honest: never claim 100 percent secure, legally compliant, accredited, or approved by NamRA or any body. Tax, privacy, levy, licence and records wording says "to be confirmed with the relevant legal bodies, authorities and entities of Namibia".
- No animations: the app runs in the simple look (`html.lite`). Do not add live motion.
- Double bookings are checked on the device before saving. Two devices that book the same room before they sync can clash: it must be shown clearly afterwards for someone to fix, never hidden.
- Every release: bump `APP_VERSION` and the top `CHANGELOG` entry in app.js, the `app.js?v=` in index.html, `version.json`, and `APPJS` plus the cache name in `sw.js`; run `node tests/check.js`; then commit and push to `main` (GitHub Pages publishes in about two minutes).
- The legal owner name for copyright and the terms is "RoyalStay Hospitality" until the owner confirms it.

## Code layout
- Source blocks are edited in `tools/*.js` and embedded into app.js with `python3 tools/embed_block.py NAME file.js` (VERT `verticals.js` is the hospitality layer: rooms, bookings, stays, folios, tabs, kitchen and bar board, guests, licences and levy; also ENT `enterprise.js`, BLAZE, SMARTAI, AGENT, HARDEN1 to HARDEN4). The accountant page is `tools/accounts_ui.js` with `node tools/embed_accounts_ui.js`. Re-run after editing the source; `node tests/check.js` says when a block is out of date.
- Lodge shops, powered by Pesa (the Mula Pride suite), are at the end of `tools/verticals.js`: the farmstall and curio shop sell on the POS in shop mode (`POS.shop`, `lsOpenTill`), with the same staff logins and the one product list. A product's `shop` is 'farmstall', 'curio', 'both' or empty; sales record `shop` and `shopName`. Once licensing is on, the shops open in the trial, with RoyalStay Premium (`LS_PREMIUM_INCLUDES_SHOPS`) or with a Pesa Pro or Business key for the lodge's own Licence reference (`State.settings.pesaShopKey`, checked by `lsVerifyPesaKey`).
- Hospitality only: `bizType()` always returns 'hospitality' and the sign up has no type choice (`tools/verticals.js`).
- Data: `Store.collection(name)`, `refs.x.doc(id).set/update/delete`, `State.*`. Money that is added up by payment method must go through `salePayParts`.
- Important deletes need a manager or owner password and a reason (`withRemoval`).

## Tests
`npm install` once, then `npm test` (Node only): it runs `tests/check.js`, builds `tests/.build`, serves it and runs every spec in `tests/specs`. `npm test -- name1 name2` runs only specs whose file name contains those words. Run long batches in the background. Specs that need sample stock call `biz_boot(p, {demo:true})`.

## Keeping records safe (tools/keep_safe.js, block KEEPSAFE, spec keepsafe_t)
* RoyalStay has its own copy of this file with its own wording. `Persist.stuck()` is '' / 'full' / 'error'; while it is set a message stays on screen and `uiOnce` refuses every key in `SAVE_GUARDED` (sales, guest payments, bookings, cancellations, spa). Add new money actions to that list.
* If IndexedDB does not open and the device had a lodge before (`pesa_db_ok`), `#dbBlocked` covers the app and nothing is written. Never fall back to an empty store there.
* The owner's recovery key IS the sync code (`recKey()`). It resets a forgotten password (`openLocalKeySheet`) and allows an erase. Erasing from the sign in page needs the password, the key, or a 24 hour wait.
* Staff accounts (tools/harden_core.js): only the owner adds owners and managers, a manager adds cashiers and stock clerks, nobody else adds anyone.
- Blaze explains his warnings (owner, 2027-01-02, "If blaze give a risk warning, and I ask what is going on, or what's wrong he must be able to answer") lives in `tools/blaze_warn.js` (BZWARN block, embed with `python3 tools/embed_block.py BZWARN blaze_warn.js`). A new kind of warning in `agentRiskFindings` or `tillPeopleFlags` needs its texts in `BW_KIND` and its records in `bwEvidence`. Spec `tests/specs/warnask_t.js`.
