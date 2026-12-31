# Links in documents (since Pesa 2026.10.627)

`tools/doc_links.js` (block DOCLINKS). Web addresses, email addresses and phone numbers open with a tap in every PDF, because `newPdfDoc()` calls `dlPdf()` for each document. Word, Excel, web page and rich text use the same finder (`dlFind`). CSV, plain text and pictures cannot hold a link.
Only http, https, mailto and tel are made. Numbers of the business that stand in a bank, tax or registration field, and numbers after words such as Account or VAT, are never a phone link.
Test: `tests/specs/doclinks_t.js`.
