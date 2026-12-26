-- 008: Restrict guest order reads.
-- Guest tracking and gift media are served by server-side token/ownership checks.
-- Keep admin checks behind the SECURITY DEFINER helper to avoid RLS recursion.
CREATE OR REPLACE FUNCTION public.is_flore_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_flore_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_flore_admin() TO anon, authenticated;

DROP POLICY IF EXISTS "Users and guests can view their own orders" ON public.orders;
DROP POLICY IF EXISTS "Users and admins can view orders" ON public.orders;

CREATE POLICY "Users and admins can view orders" ON public.orders
  FOR SELECT USING (
    ((SELECT auth.uid()) IS NOT NULL AND user_id = (SELECT auth.uid()))
    OR (SELECT public.is_flore_admin())
  );
