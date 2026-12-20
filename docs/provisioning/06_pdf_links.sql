-- Pesa PDF links: a PRIVATE storage bucket for the PDFs that Send now by email links to.
-- Run once in the Supabase SQL editor of the shop's own project.
-- The bucket is private: a file can only be opened through a signed link that the invoicelink function makes,
-- and that link stops working after the number of days set in PDF_LINK_DAYS (30 by default).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pesa-docs', 'pesa-docs', false, 3000000, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 3000000, allowed_mime_types = array['application/pdf'];
-- No storage policies are added on purpose: only the function, using the service key, can write or sign.
