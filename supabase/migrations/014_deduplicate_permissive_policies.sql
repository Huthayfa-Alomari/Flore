-- Remove overlapping permissive RLS policies without changing intended access.
-- Public catalog reads remain public; writes remain admin-only.
-- Order updates remain available to admins and the assigned driver.
-- Profile reads remain available to the owner and admins.

begin;

drop policy if exists "Admin can update orders" on public.orders;
drop policy if exists "Assigned driver can update delivery info" on public.orders;
create policy "Admins and assigned drivers can update orders"
on public.orders
for update
to public
using (
    (select public.is_flore_admin())
    or driver_id = (select auth.uid())
)
with check (
    (select public.is_flore_admin())
    or driver_id = (select auth.uid())
);

drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Admin can view all profiles" on public.profiles;
create policy "Users and admins can view profiles"
on public.profiles
for select
to public
using (
    id = (select auth.uid())
    or (select public.is_flore_admin())
);

-- The former FOR ALL policy also applied to SELECT and overlapped the public
-- read policy. Split its write permissions into explicit admin-only policies.
drop policy if exists "Flower types are writable by admin only" on public.flower_types;
create policy "Flower types insert by admin" on public.flower_types
for insert to public with check ((select public.is_flore_admin()));
create policy "Flower types update by admin" on public.flower_types
for update to public using ((select public.is_flore_admin()))
with check ((select public.is_flore_admin()));
create policy "Flower types delete by admin" on public.flower_types
for delete to public using ((select public.is_flore_admin()));

drop policy if exists "Wrap options are writable by admin only" on public.wrap_options;
create policy "Wrap options insert by admin" on public.wrap_options
for insert to public with check ((select public.is_flore_admin()));
create policy "Wrap options update by admin" on public.wrap_options
for update to public using ((select public.is_flore_admin()))
with check ((select public.is_flore_admin()));
create policy "Wrap options delete by admin" on public.wrap_options
for delete to public using ((select public.is_flore_admin()));

drop policy if exists "Vase options are writable by admin only" on public.vase_options;
create policy "Vase options insert by admin" on public.vase_options
for insert to public with check ((select public.is_flore_admin()));
create policy "Vase options update by admin" on public.vase_options
for update to public using ((select public.is_flore_admin()))
with check ((select public.is_flore_admin()));
create policy "Vase options delete by admin" on public.vase_options
for delete to public using ((select public.is_flore_admin()));

drop policy if exists "Greenery options are writable by admin only" on public.greenery_options;
create policy "Greenery options insert by admin" on public.greenery_options
for insert to public with check ((select public.is_flore_admin()));
create policy "Greenery options update by admin" on public.greenery_options
for update to public using ((select public.is_flore_admin()))
with check ((select public.is_flore_admin()));
create policy "Greenery options delete by admin" on public.greenery_options
for delete to public using ((select public.is_flore_admin()));

drop policy if exists "Bouquet sizes are writable by admin only" on public.bouquet_sizes;
create policy "Bouquet sizes insert by admin" on public.bouquet_sizes
for insert to public with check ((select public.is_flore_admin()));
create policy "Bouquet sizes update by admin" on public.bouquet_sizes
for update to public using ((select public.is_flore_admin()))
with check ((select public.is_flore_admin()));
create policy "Bouquet sizes delete by admin" on public.bouquet_sizes
for delete to public using ((select public.is_flore_admin()));

commit;
