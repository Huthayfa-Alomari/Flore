-- 010: Add an unguessable bearer token for guest order tracking and gift uploads.
-- Existing order IDs are not exposed as the guest tracking credential anymore.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS tracking_token uuid;

UPDATE public.orders
SET tracking_token = gen_random_uuid()
WHERE tracking_token IS NULL;

ALTER TABLE public.orders
  ALTER COLUMN tracking_token SET DEFAULT gen_random_uuid(),
  ALTER COLUMN tracking_token SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS orders_tracking_token_uidx
  ON public.orders (tracking_token);
