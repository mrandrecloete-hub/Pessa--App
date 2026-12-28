# Licence admin: signing keys, requests and two step sending

One Supabase project and one signing key pair serve both Pesa and RoyalStay Hospitality. Everything here is yours to set up once.
The private key is made on the server and kept in Supabase Vault. It is never emailed, shown, returned by a function, logged, or put in the repo or a browser.

## The simple way (no email account needed)

The function `docs/provisioning/licence-function-small.ts` works without Resend, a domain or PDFs. Only one secret is needed: `ADMIN_EMAIL`.
The owner opens `tools/licence_admin.html` (the server address is filled in already), signs in, taps **Set up signing keys** once and downloads the
encrypted backup. A shop taps **I have paid**, the owner checks the bank, taps **Confirm payment** and **Send to customer**, and the shop's app collects
its licence by itself. No emails are sent, so the owner opens the admin page to see new requests. The emails and PDFs below can be added later by
deploying the full function and its secrets. Build both files with `python3 tools/build_licence_function.py <path to esbuild>`.

## What you set up in Supabase (in this order)

1. **Project.** Create (or use) your own Supabase project, separate from any shop's sync project.
2. **Tables and Vault.** SQL Editor: run `03_licence_requests.sql`, then `05_licence_admin.sql` (adds the new statuses, the public key table and the three Vault helper functions). Both are safe to run again. Check Database, Extensions: `supabase_vault` is on.
3. **Your admin login.** Authentication, Users, Add user: your email and a strong password, tick auto confirm. Authentication, Providers, Email: turn **sign ups off** so nobody else can register. Turn on two factor sign in on your Supabase account. (The function only accepts the user whose email equals ADMIN_EMAIL and is confirmed.)
4. **Resend.** Verify a sending domain or address in Resend and create an API key.
5. **Secrets** (Edge Functions, Secrets, or `supabase secrets set`):
   - `RESEND_API_KEY` : the Resend key
   - `MAIL_FROM` : for example `Mula Pride Technologies <licences@your-domain>`
   - `ADMIN_EMAIL` : your admin login email (also where notices, previews and copies are sent)
   - `ADMIN_PAGE_URL` : where you will open the admin page, for example `https://pesanamibia.abrdns.com/tools/licence_admin.html`
   - optional `SELLER_WHATSAPP` (shown in customer emails) and `MAIL_REPLY_TO`
   Supabase fills `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` by itself. Never type the service role key anywhere else.
6. **Deploy.** `supabase link --project-ref <ref>` then `supabase functions deploy licence --no-verify-jwt`. (No JWT check at the gateway because the apps call it without a login; the function checks your login itself on every admin action.) The address is `https://<ref>.supabase.co/functions/v1/licence`.

## First time: signing keys

1. Open the admin page, enter the project URL and the **anon** key (Project Settings, API), sign in with your admin login.
2. Tap **Set up signing keys**. You get an email with the public key, its fingerprint and the date. Compare the fingerprint shown on the page and in the email.
3. Tap **Download encrypted backup**, type a passphrase (12 characters or more, typed twice). The file holds the private key encrypted with that passphrase. The passphrase is never stored. Keep the file and the passphrase in different safe places. To open a backup on your own computer: `node tools/licence_backup_decrypt.mjs backup.json`.
4. Put the public key into both apps: `node tools/apply_public_key.js '<public key JSON>'` (it refuses a private key), then release Pesa and RoyalStay (the release steps in CLAUDE.md and `node tools/bump.js` in royalstay). Licensing switches on with that release.
5. In both apps set `LIC_SERVER` to the function address above, set `LIC_ENFORCE_FROM` (the day trials start counting) and fill `PAY_DETAILS` with your bank details.

If keys already exist, **Replace keys** needs you to type `REPLACE KEYS` and warns that every licence already issued stops working until the apps carry the new public key and customers get new licences.

## Every day

1. A customer taps **I have paid** in the app. A request is saved ("awaiting payment") and you are emailed the details with a link to the admin page.
2. Check the money is in your bank. On the admin page tap **Confirm payment** (check the amount, date and bank reference). The server signs the key, makes the proof of payment and licence certificate PDFs and emails **you** a preview. Status: "ready to send". Nothing has gone to the customer and the app cannot collect the key yet.
3. Look at the preview. Tap **Send to customer**. The customer is emailed the key, the steps and both PDFs, you get a copy, and the request is marked "issued" with the date. Only now can the app collect the key by itself.
4. **Reject** or **Cancel** closes a request at any time before it is issued. The customer is not emailed.

Both steps are checked on the server: Send is refused unless the request is "ready to send", and "ready to send" can only be reached by Confirm payment. Two taps cannot both win.

## Records

Every request and issued licence stays in `licence_requests` (Table Editor) and the admin page can download a CSV of all records. The CSV leaves out the licence key itself, on purpose.

## Tests

`npm test -- licadmin licsrv` runs the server logic (`tests/specs/licadmin_t.js`), the admin page in a browser (`licadmin_ui_t.js`) and the app end to end (`licsrv_t.js`, in both repos' folders). They use an in-memory database, vault and email. The real Supabase, Vault and Resend can only be tested by you after setup: do one throwaway request first.
