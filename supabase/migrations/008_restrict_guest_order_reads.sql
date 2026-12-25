-- 008: Restrict guest order reads.
-- Guest tracking is served by the server-side tracking page using service role.
-- Guest gift-media ownership is checked in the API route using service role.
-- The anon/authenticated roles must not be able to enumerate guest orders.
DROP POLICY IF EXISTS "Users and guests can view their own orders" ON public.orders;
DROP POLICY IF EXISTS "Users and admins can view orders" ON public.orders;

CREATE POLICY "Users and admins can view orders" ON public.orders
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );
