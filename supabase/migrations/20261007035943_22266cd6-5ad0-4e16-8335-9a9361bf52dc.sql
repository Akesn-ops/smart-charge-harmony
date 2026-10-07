-- 1. Reviews: author-only updates, rating/comment only
DROP POLICY IF EXISTS "drivers update own reviews" ON public.reviews;
CREATE POLICY "authors update own reviews" ON public.reviews FOR UPDATE TO authenticated
  USING (auth.uid() = author_id) WITH CHECK (auth.uid() = author_id);
REVOKE UPDATE ON public.reviews FROM authenticated, anon;
GRANT UPDATE (rating, comment) ON public.reviews TO authenticated;

-- 2. Chargers: computed/secret columns not updatable by clients
REVOKE UPDATE ON public.chargers FROM authenticated, anon;
GRANT UPDATE (id, host_id, name, description, address, city, country, latitude, longitude, connector, power_kw, price_per_kwh, currency, visibility, is_available, photo_url, created_at, updated_at) ON public.chargers TO authenticated;

-- 3. Top-up requests: server-only writes
DROP POLICY IF EXISTS "Users can create own top-up requests" ON public.top_up_requests;
REVOKE INSERT, UPDATE ON public.top_up_requests FROM authenticated, anon;