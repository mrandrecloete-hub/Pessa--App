# PDF links (Send now by email with a link to the PDF)

EmailJS's free plan cannot attach a Pesa PDF (it allows only 50 KB a message). With PDF links on, **Send now by email** keeps the
email short and adds a link, so the customer opens the PDF with one tap. The PDF is kept in the shop's OWN Supabase project, in a
**private** storage bucket, under a long random name. A small function (`supabase/functions/invoicelink`) stores it and makes a link
that stops working after 30 days. The Supabase service key lives only in that function, never in the app or the website.

Honest limits, so nobody is surprised:
- Anyone who has the link can open that one document until it expires. Send it only to the customer. Pesa never lists or searches the files.
- The files stay in your storage after the link expires. Delete old ones in the Supabase dashboard, Storage, pesa-docs, when you no longer need them.
- Supabase's free plan has a storage limit. Pesa PDFs are small, but check your usage in the dashboard.
- The link key is stored on the device that sends. Treat a lost phone like a lost key: change `PESA_LINK_KEY` (below) and the old one stops working.
- This was built and tested against a stand in for Supabase Storage. The first real link is yours to check.

## 1. Supabase (once per shop, in the shop's own project)
1. In the Supabase dashboard, SQL editor, run the file `docs/provisioning/06_pdf_links.sql`. It makes the private bucket `pesa-docs`.
2. Install the Supabase CLI and log in. From this repository folder: `supabase link --project-ref <the shop's project ref>`
3. Make a long random phrase for the link key, then set the secret:
   `supabase secrets set PESA_LINK_KEY='<long random phrase>'`
   Optional: `PDF_LINK_DAYS` (how many days a link works, default 30, at most 365) and `PDF_BUCKET` (default `pesa-docs`).
   `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set by Supabase itself.
4. Deploy: `supabase functions deploy invoicelink --no-verify-jwt`
   The address is `https://<project ref>.supabase.co/functions/v1/invoicelink`.

## 2. Pesa (on each device that sends)
1. Settings, Notifications and email, PDF links: paste the address and the same link key, tap **Save PDF link settings**.
2. Tap **Test PDF link**. It should say that PDF links are working.
3. Make sure Send now by email is already set up (EmailJS service, public key and the message Template ID).
4. Open an invoice, Share, type the customer's email and tap **Send now by email**. The email now has "Open the PDF" and the link.
   The EmailJS message template must show `{{message}}` in its body, because the link is part of the message text.

If the link cannot be made (no internet, wrong key, missing bucket), the email is still sent without the link and Pesa says why.
The function logic is tested in Node with `node tests/link_t.mjs`.
