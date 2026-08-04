-- 1. Profiles: no anonymous or cross-user full reads
DROP POLICY IF EXISTS "profiles readable by all" ON public.profiles;
REVOKE SELECT ON public.profiles FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

CREATE POLICY "users read own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- Limited public-display directory (name + avatar only)
CREATE OR REPLACE VIEW public.public_profiles
WITH (security_invoker = false) AS
SELECT id, full_name, avatar_url FROM public.profiles;

REVOKE ALL ON public.public_profiles FROM anon;
GRANT SELECT ON public.public_profiles TO authenticated;
GRANT ALL ON public.public_profiles TO service_role;

-- 2. Reviews: authenticated-only reads
DROP POLICY IF EXISTS "reviews viewable by all" ON public.reviews;
REVOKE SELECT ON public.reviews FROM anon;
CREATE POLICY "reviews viewable by authenticated"
ON public.reviews FOR SELECT
TO authenticated
USING (true);

-- 3. SECURITY DEFINER functions: not directly callable by app users
REVOKE ALL ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO service_role;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.seed_demo_chargers() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seed_demo_chargers() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.simulate_payment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.simulate_payment(uuid) TO authenticated, service_role;