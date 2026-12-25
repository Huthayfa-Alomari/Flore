-- 013: Database-backed rate limiting fallback when Upstash is not configured.
-- One row per identifier/tier keeps storage bounded; updates are atomic.
CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  identifier_hash text NOT NULL,
  tier text NOT NULL CHECK (tier IN ('strict', 'admin', 'ai')),
  window_start bigint NOT NULL,
  request_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (identifier_hash, tier)
);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.api_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.api_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.consume_api_rate_limit(
  p_identifier text,
  p_tier text
)
RETURNS TABLE (
  allowed boolean,
  limit_count integer,
  remaining integer,
  reset_at bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_limit integer;
  v_window_seconds integer;
  v_window_start bigint;
  v_count integer;
BEGIN
  CASE p_tier
    WHEN 'strict' THEN v_limit := 10; v_window_seconds := 60;
    WHEN 'admin' THEN v_limit := 30; v_window_seconds := 60;
    WHEN 'ai' THEN v_limit := 20; v_window_seconds := 3600;
    ELSE RAISE EXCEPTION 'Unsupported rate limit tier';
  END CASE;

  v_window_start := floor(extract(epoch FROM clock_timestamp()) / v_window_seconds)::bigint;

  INSERT INTO public.api_rate_limits (identifier_hash, tier, window_start, request_count)
  VALUES (md5(coalesce(p_identifier, 'unknown')), p_tier, v_window_start, 1)
  ON CONFLICT (identifier_hash, tier) DO UPDATE
    SET window_start = EXCLUDED.window_start,
        request_count = CASE
          WHEN public.api_rate_limits.window_start = EXCLUDED.window_start
            THEN public.api_rate_limits.request_count + 1
          ELSE 1
        END,
        updated_at = clock_timestamp()
  RETURNING request_count INTO v_count;

  RETURN QUERY SELECT
    v_count <= v_limit,
    v_limit,
    GREATEST(v_limit - v_count, 0),
    (v_window_start + 1) * v_window_seconds;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_api_rate_limit(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_api_rate_limit(text, text) TO service_role;
