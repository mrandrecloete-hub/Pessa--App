# Pesa email: documents from the pesanamibia.com address

One setup by the seller, for all shops. Shops need no EmailJS account: they confirm their own email address with a code in Settings, Notifications and email, Pesa email.
The option stays hidden in Pesa until both secrets below are saved.

1. Resend: open a free account and add the domain `pesanamibia.com`. Let Resend add its records to Cloudflare, or add them by hand. Wait for **Verified**. These records do not touch Cloudflare Email Routing (receiving).
2. Resend, API keys: create a key with **Sending access** for `pesanamibia.com` only.
3. Supabase, the licence project: run `09_pesa_mail.sql` (done 2026-12-28) and deploy `supabase/functions/mail` without JWT checking (done 2026-12-28).
4. Supabase, Edge Functions, Secrets: add `RESEND_API_KEY` (the key) and `MAIL_SHOP_FROM` (`invoices@pesanamibia.com`). Type the key only there, never in Pesa, a chat or a file.
5. For licence emails from the admin page also add `MAIL_FROM` (`Pesa <licence@pesanamibia.com>`).

Staff logins (since Pesa 2026.10.626): the action `staff` emails a new employee their username and temporary PIN or password. An approved business needs no setup for it: the service compares its access pass with the one saved in `access_requests`. The words are fixed in the service, at most 20 a day per business. Test: `tests/specs/staffdel_t.js`.

Safety: one receiver per email, PDF only, web links removed except to pesanamibia.com, 20 emails a day per shop, 80 a day and 2,900 a month for all shops (Resend's free plan allows 100 and 3,000). No customer address or message is stored in our tables.
Stop a shop: in the table `pesa_mail_shops` set `blocked` to true. More emails: move to a paid Resend plan and raise `LIMITS` in `_shared/mailhandler.mjs`.
Tests: `node tests/mail_srv_t.mjs` and `tests/specs/pesamail_t.js`.

RoyalStay uses the same service (since RoyalStay 2026.11.64). It sends `app: 'royalstay'`, so guests see `The lodge via RoyalStay` from `royalstay@` on the same domain, and replies go to the lodge. Both apps share the 80 emails a day. Test: `royalstay/tests/specs/rsmail_t.js`.

The `account` function (log in from other devices) serves both apps in the same way (since RoyalStay 2026.11.65). RoyalStay's log ins are stored under `royalstay:` and the email address, so one address can have a shop and a lodge. Tests: `tests/account_srv_t.mjs`, `tests/specs/acctlogin_t.js` and `royalstay/tests/specs/acctlogin_t.js` (that one needs `tests/account_mock.mjs` and `supabase/functions/_shared` from the root).
