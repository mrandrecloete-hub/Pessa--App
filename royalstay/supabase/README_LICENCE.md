# Licence server

RoyalStay and Pesa share ONE licence server, one signing key pair and one admin page, kept in the Pesa repository
(`supabase/functions/licence`, `tools/licence_admin.html`, `docs/provisioning/LICENCE_ADMIN.md`).
The older single step licence function in this folder is not used and must not be deployed: it approves and emails in one step.
