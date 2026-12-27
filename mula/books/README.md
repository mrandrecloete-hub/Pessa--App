# Mula Books (mula/books/)

Bookkeeping for many companies, a Mula Pride Technologies CC product to sell. Served at `/mula/books/`, `noindex` for now, not linked from the site.

- **Offline first.** Static files only. Each company's books are one record in the browser's IndexedDB database `mulabooks` (falls back to localStorage `mbk_co_*` only where IndexedDB is missing). `mbk_cur` remembers the open company. Nothing is sent anywhere. Backup and restore as a JSON file per company (Settings, Backup).
- **Same address as Pesa.** Never tell anyone to clear the site's data: Pesa, Mula Pride Documents and Mula Books share `pesanamibia.abrdns.com`. Pesa's own "erase" removes localStorage keys except `hosp:` and `rsi:`, which only clears `mbk_cur` here; the books in IndexedDB are not touched.
- **Installable app.** `manifest.json` (id and scope `/mula/books/`), icons in `assets/` (PNG files are ignored by the repo's .gitignore, so add them with `git add -f`), `sw.js` keeps every file for offline use (network first). Bump `VERSION` in sw.js and every `?v=` in index.html and sw.js FILES with each update.
- **engine.js** (window.MB, also a Node module) holds every bookkeeping rule: chart of accounts (Namibian layout), journals in whole cents that must balance before they are saved, posted journals never edited (reverse instead), invoices, credit notes, supplier bills and credits, receipts and payments with allocation, bank entries with VAT inside, transfers, VAT payments, opening balances (difference to 3900 Opening balance clearing), bank CSV import (Namibian date and number formats, duplicate lines skipped), suggestions (book entry, open invoice or bill, rule, learned from earlier choices), auto matching of sure matches, reconciliation, monthly repeating entries, month lock, SHA-256 audit chain with a hash of every posted journal, and `runChecks` (18 checks).
- **VAT** only when a VAT number is saved; rate per company (15 by default). VAT figures are working figures to be confirmed with NamRA.
- **app.js** is the screens (hash routes: home, sales, purchases, doc, edit, contact, bank, journals, journal, newjournal, opening, reports, report, checks, more, settings, audit, companies). PDFs with jsPDF from the site root.
- **sample.js** builds the made up "Sample: Kalahari Hardware CC" with nine months of books and a bank statement; used by "Try the sample company" and the tests.

## Tests
- `node mula/books/tests/engine.test.js`: hand worked books checked to the cent, the sample company at every month end, and attempts to break the books (34 tests).
- `NODE_PATH=<dir>/node_modules node mula/books/tests/ui.test.js`: the screens in jsdom with fake-indexeddb (install `jsdom` and `fake-indexeddb` in a folder outside the repo).

## Next
Cloud sync and logins (needs the owner's Supabase project), licence codes for selling.
