-- 011: Align the orders table with the checkout, recipient-address and gift flows.
-- Additive and safe for existing orders; no rows are deleted or rewritten except generated tokens.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_time_slot text,
  ADD COLUMN IF NOT EXISTS is_anonymous_gift boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS awaiting_recipient_address boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS recipient_name text,
  ADD COLUMN IF NOT EXISTS recipient_phone text,
  ADD COLUMN IF NOT EXISTS recipient_address_token uuid DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS gift_token uuid DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS gift_media_url text,
  ADD COLUMN IF NOT EXISTS gift_media_type text;

UPDATE public.orders
SET recipient_address_token = COALESCE(recipient_address_token, gen_random_uuid()),
    gift_token = COALESCE(gift_token, gen_random_uuid())
WHERE recipient_address_token IS NULL OR gift_token IS NULL;

ALTER TABLE public.orders
  ALTER COLUMN recipient_address_token SET NOT NULL,
  ALTER COLUMN gift_token SET NOT NULL,
  ALTER COLUMN delivery_address DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS orders_recipient_address_token_uidx
  ON public.orders (recipient_address_token);
CREATE UNIQUE INDEX IF NOT EXISTS orders_gift_token_uidx
  ON public.orders (gift_token);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'orders_gift_media_type_check'
      AND conrelid = 'public.orders'::regclass
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_gift_media_type_check
      CHECK (gift_media_type IS NULL OR gift_media_type IN ('audio', 'video'));
  END IF;
END $$;
