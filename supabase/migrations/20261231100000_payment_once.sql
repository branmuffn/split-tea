-- A payment typed in by hand, sent twice after a bad connection, is stored once (review 2026-12-31).
-- Safe to run again. Until it runs, the app stores payments the way it did before.
alter table public.payments
  -- The number the form gave a payment before sending it, so the same one sent twice is stored once (2026-12-31).
  add column if not exists client_id uuid;
create unique index if not exists payments_client_id_idx on public.payments (client_id);
