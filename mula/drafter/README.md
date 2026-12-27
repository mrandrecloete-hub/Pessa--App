# Mula Pride Documents (mula/drafter/)

A page for the owner that drafts Mula Pride Technologies CC documents on the letterhead: letter, quotation, invoice, proposal, members' resolution, memo or notice, blank page. Served at `/mula/drafter/`, not linked from the site, `noindex`.

- Runs in the browser only. Documents, settings, the stamp and the Blaze key are kept in that browser (localStorage keys `mpd_*`). Backup and restore under Settings (stamp and Blaze key are left out of the backup file).
- PDF: jsPDF from the site root (`../../jspdf.umd.min.js`) with Inter and Montserrat from `mula/fonts`. The layout (`build()` in drafter.js) makes simple drawing steps used by both the on screen preview (canvas) and the PDF, so they match.
- Word: `assets/template.docx` (letterhead header bands, footer with page number, Inter embedded) filled with JSZip (`lib/`, MIT).
- Stamp: the repository is public, so the stamp picture is NOT in it. The owner loads it once in Settings; the page clears the date box and writes the document's own date (`assets/stamp-date.ttf`, Roboto Condensed Bold subset, OFL). Box position is measured on the owner's plain stamp (682 x 390).
- Invoices show no VAT unless a VAT number is saved in Settings (then they become tax invoices and add VAT at the saved rate).
- Blaze (optional): "Draft with Blaze" calls the owner's Blaze computer (`/v1/chat/completions`, falls back to `/completion`) with the address and key saved on that device. It only fills the text box; the owner checks it.
- Installable app (owner, 2026-12-27: "Make it downloadable to system"): `manifest.json` (id and scope `/mula/drafter/`), icons in `assets/icon-*.png`, and `sw.js` which keeps every file on the device so it works offline (network first, kept copy when offline). Bump `VERSION` in sw.js and the `?v=` in index.html (and in sw.js FILES) with every update. Install buttons: top bar (when the browser offers it) and Settings.
