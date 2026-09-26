-- wallets
DROP POLICY IF EXISTS "users update own wallet" ON public.wallets;
REVOKE INSERT, UPDATE, DELETE ON public.wallets FROM anon, authenticated;
-- charging_sessions
DROP POLICY IF EXISTS "drivers update own sessions" ON public.charging_sessions;
DROP POLICY IF EXISTS "drivers create sessions" ON public.charging_sessions;
REVOKE INSERT, UPDATE, DELETE ON public.charging_sessions FROM anon, authenticated;
-- reservations
DROP POLICY IF EXISTS "drivers or host update reservations" ON public.reservations;
DROP POLICY IF EXISTS "drivers create reservations" ON public.reservations;
REVOKE INSERT, UPDATE, DELETE ON public.reservations FROM anon, authenticated;
-- user_roles
DROP POLICY IF EXISTS "users insert own role" ON public.user_roles;
CREATE POLICY "users insert own non-admin role" ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND role IN ('driver'::app_role, 'host'::app_role));
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM anon;
REVOKE UPDATE, DELETE ON public.user_roles FROM authenticated;
-- payments / wallet_transactions
DROP POLICY IF EXISTS "users create own payments" ON public.payments;
DROP POLICY IF EXISTS "users insert own wallet tx" ON public.wallet_transactions;
REVOKE INSERT, UPDATE, DELETE ON public.payments FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.wallet_transactions FROM anon, authenticated;
-- global hygiene
REVOKE TRUNCATE, REFERENCES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.chargers, public.profiles, public.reviews, public.favorites, public.top_up_requests FROM anon;
-- ensure service_role keeps full access
GRANT ALL ON public.wallets, public.charging_sessions, public.reservations, public.user_roles, public.payments, public.wallet_transactions, public.reviews, public.top_up_requests TO service_role;