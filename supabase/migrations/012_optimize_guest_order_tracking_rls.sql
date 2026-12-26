-- 012: Keep auth helper calls initplan-optimized on the orders SELECT policy.
DROP POLICY IF EXISTS "Users and admins can view orders" ON public.orders;
CREATE POLICY "Users and admins can view orders" ON public.orders
  FOR SELECT USING (
    ((SELECT auth.uid()) IS NOT NULL AND user_id = (SELECT auth.uid()))
    OR (SELECT public.is_flore_admin())
  );
