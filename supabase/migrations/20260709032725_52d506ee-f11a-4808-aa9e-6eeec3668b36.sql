
-- ============ ENUMS ============
CREATE TYPE public.app_role AS ENUM ('driver', 'host', 'admin');
CREATE TYPE public.connector_type AS ENUM ('type2', 'ccs', 'chademo', 'nacs', 'tesla', 'schuko');
CREATE TYPE public.charger_visibility AS ENUM ('public', 'community', 'private');
CREATE TYPE public.reservation_status AS ENUM ('pending', 'confirmed', 'in_progress', 'completed', 'cancelled');
CREATE TYPE public.payment_status AS ENUM ('pending', 'succeeded', 'failed', 'refunded');

-- ============ PROFILES ============
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  avatar_url TEXT,
  country TEXT DEFAULT 'CL',
  preferred_language TEXT DEFAULT 'es' CHECK (preferred_language IN ('es','en','ar')),
  vehicle_make TEXT,
  vehicle_model TEXT,
  vehicle_battery_kwh NUMERIC(6,2),
  vehicle_connector public.connector_type,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles readable by all" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "users insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- ============ USER ROLES ============
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users view own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users insert own role" ON public.user_roles FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;

-- ============ CHARGERS ============
CREATE TABLE public.chargers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  address TEXT NOT NULL,
  city TEXT,
  country TEXT NOT NULL DEFAULT 'CL',
  latitude NUMERIC(10,7) NOT NULL,
  longitude NUMERIC(10,7) NOT NULL,
  connector public.connector_type NOT NULL,
  power_kw NUMERIC(6,2) NOT NULL,
  price_per_kwh NUMERIC(10,4) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CLP',
  visibility public.charger_visibility NOT NULL DEFAULT 'public',
  is_available BOOLEAN NOT NULL DEFAULT true,
  photo_url TEXT,
  rating NUMERIC(3,2) DEFAULT 0,
  total_sessions INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX chargers_location_idx ON public.chargers (latitude, longitude);
CREATE INDEX chargers_host_idx ON public.chargers (host_id);
GRANT SELECT ON public.chargers TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chargers TO authenticated;
GRANT ALL ON public.chargers TO service_role;
ALTER TABLE public.chargers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public chargers viewable by all" ON public.chargers FOR SELECT USING (visibility = 'public' OR host_id = auth.uid());
CREATE POLICY "hosts insert own chargers" ON public.chargers FOR INSERT WITH CHECK (auth.uid() = host_id);
CREATE POLICY "hosts update own chargers" ON public.chargers FOR UPDATE USING (auth.uid() = host_id);
CREATE POLICY "hosts delete own chargers" ON public.chargers FOR DELETE USING (auth.uid() = host_id);

-- ============ RESERVATIONS ============
CREATE TABLE public.reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  charger_id UUID NOT NULL REFERENCES public.chargers(id) ON DELETE CASCADE,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  status public.reservation_status NOT NULL DEFAULT 'pending',
  estimated_kwh NUMERIC(8,2),
  estimated_cost NUMERIC(10,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX reservations_driver_idx ON public.reservations (driver_id);
CREATE INDEX reservations_charger_idx ON public.reservations (charger_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reservations TO authenticated;
GRANT ALL ON public.reservations TO service_role;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "drivers view own reservations" ON public.reservations FOR SELECT
  USING (auth.uid() = driver_id OR EXISTS (SELECT 1 FROM public.chargers c WHERE c.id = charger_id AND c.host_id = auth.uid()));
CREATE POLICY "drivers create reservations" ON public.reservations FOR INSERT WITH CHECK (auth.uid() = driver_id);
CREATE POLICY "drivers or host update reservations" ON public.reservations FOR UPDATE
  USING (auth.uid() = driver_id OR EXISTS (SELECT 1 FROM public.chargers c WHERE c.id = charger_id AND c.host_id = auth.uid()));

-- ============ CHARGING SESSIONS ============
CREATE TABLE public.charging_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id UUID REFERENCES public.reservations(id) ON DELETE CASCADE,
  driver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  charger_id UUID NOT NULL REFERENCES public.chargers(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  kwh_delivered NUMERIC(8,2) DEFAULT 0,
  total_cost NUMERIC(10,2) DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'CLP',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.charging_sessions TO authenticated;
GRANT ALL ON public.charging_sessions TO service_role;
ALTER TABLE public.charging_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sessions visible to driver or host" ON public.charging_sessions FOR SELECT
  USING (auth.uid() = driver_id OR EXISTS (SELECT 1 FROM public.chargers c WHERE c.id = charger_id AND c.host_id = auth.uid()));
CREATE POLICY "drivers create sessions" ON public.charging_sessions FOR INSERT WITH CHECK (auth.uid() = driver_id);
CREATE POLICY "drivers update own sessions" ON public.charging_sessions FOR UPDATE USING (auth.uid() = driver_id);

-- ============ PAYMENTS ============
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES public.charging_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CLP',
  provider TEXT NOT NULL DEFAULT 'simulated',
  status public.payment_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users view own payments" ON public.payments FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users create own payments" ON public.payments FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============ REVIEWS ============
CREATE TABLE public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  charger_id UUID NOT NULL REFERENCES public.chargers(id) ON DELETE CASCADE,
  driver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (charger_id, driver_id)
);
GRANT SELECT ON public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reviews viewable by all" ON public.reviews FOR SELECT USING (true);
CREATE POLICY "drivers create own reviews" ON public.reviews FOR INSERT WITH CHECK (auth.uid() = driver_id);
CREATE POLICY "drivers update own reviews" ON public.reviews FOR UPDATE USING (auth.uid() = driver_id);

-- ============ WALLETS ============
CREATE TABLE public.wallets (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'CLP',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.wallets TO authenticated;
GRANT ALL ON public.wallets TO service_role;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users view own wallet" ON public.wallets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users update own wallet" ON public.wallets FOR UPDATE USING (auth.uid() = user_id);

CREATE TABLE public.wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CLP',
  description TEXT,
  kind TEXT NOT NULL DEFAULT 'debit',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.wallet_transactions TO authenticated;
GRANT ALL ON public.wallet_transactions TO service_role;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users view own wallet tx" ON public.wallet_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users insert own wallet tx" ON public.wallet_transactions FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============ FAVORITES ============
CREATE TABLE public.favorites (
  driver_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  charger_id UUID NOT NULL REFERENCES public.chargers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (driver_id, charger_id)
);
GRANT SELECT, INSERT, DELETE ON public.favorites TO authenticated;
GRANT ALL ON public.favorites TO service_role;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users manage own favorites" ON public.favorites FOR ALL USING (auth.uid() = driver_id) WITH CHECK (auth.uid() = driver_id);

-- ============ TRIGGERS ============
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_chargers_updated BEFORE UPDATE ON public.chargers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_reservations_updated BEFORE UPDATE ON public.reservations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-create profile, driver role, and wallet on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, preferred_language)
    VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)), COALESCE(NEW.raw_user_meta_data->>'preferred_language','es'));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'driver') ON CONFLICT DO NOTHING;
  INSERT INTO public.wallets (user_id, balance, currency) VALUES (NEW.id, 50000, 'CLP') ON CONFLICT DO NOTHING;
  INSERT INTO public.wallet_transactions (user_id, amount, currency, description, kind)
    VALUES (NEW.id, 50000, 'CLP', 'Welcome credit', 'credit');
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ DEMO CHARGERS ============
-- Owned by a synthetic system uuid; will be reassigned when a real host claims them.
-- Using a fixed zero UUID as placeholder host — will be filtered out or shown as "ChargeLink Demo"
DO $$
DECLARE demo_host UUID := '00000000-0000-0000-0000-000000000001';
BEGIN
  -- Insert placeholder profile for demo host without touching auth.users
  -- Since profiles.id FKs to auth.users, we skip the profile insert and rely on join being nullable in the app.
  NULL;
END $$;
