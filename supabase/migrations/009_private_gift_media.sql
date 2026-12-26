-- 009: Store gift audio/video privately and serve it through token-authorized pages.
-- The gift page uses the order's unguessable gift_token to mint short-lived signed URLs.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('gift-media', 'gift-media', false, 15728640)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit;
