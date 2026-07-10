
-- ============ RESERVATIONS ============
-- Convert enum column to text so we can add statuses cleanly
ALTER TABLE public.reservations ALTER COLUMN status TYPE text USING status::text;
ALTER TABLE public.reservations ALTER COLUMN status SET DEFAULT 'pending';
ALTER TABLE public.reservations ADD CONSTRAINT reservations_status_check
  CHECK (status IN ('pending','confirmed','checked_in','in_progress','completed','cancelled','no_show'));
ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS qr_token uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS reservations_qr_token_key ON public.reservations(qr_token);

-- ============ CHARGERS ============
ALTER TABLE public.chargers ADD COLUMN IF NOT EXISTS qr_code uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS chargers_qr_code_key ON public.chargers(qr_code);

-- ============ CHARGING SESSIONS ============
ALTER TABLE public.charging_sessions ADD COLUMN IF NOT EXISTS live_kwh numeric NOT NULL DEFAULT 0;
ALTER TABLE public.charging_sessions ADD COLUMN IF NOT EXISTS live_percent numeric NOT NULL DEFAULT 0;
ALTER TABLE public.charging_sessions ADD COLUMN IF NOT EXISTS final_cost numeric;
ALTER TABLE public.charging_sessions ALTER COLUMN status SET DEFAULT 'active';

-- ============ REVIEWS (mutual) ============
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS author_id uuid;
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS author_role text CHECK (author_role IN ('driver','host'));
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS target_user_id uuid;
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS session_id uuid REFERENCES public.charging_sessions(id) ON DELETE SET NULL;
ALTER TABLE public.reviews ALTER COLUMN driver_id DROP NOT NULL;
-- New insert policy covering both roles
DROP POLICY IF EXISTS "drivers create own reviews" ON public.reviews;
CREATE POLICY "authors create own reviews" ON public.reviews FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = author_id OR auth.uid() = driver_id);

-- ============ SIMULATE PAYMENT RPC ============
CREATE OR REPLACE FUNCTION public.simulate_payment(_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s record;
  c record;
  cost numeric;
  fee numeric;
  payout numeric;
  driver_bal numeric;
BEGIN
  SELECT * INTO s FROM public.charging_sessions WHERE id = _session_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Session not found'; END IF;
  IF s.driver_id <> auth.uid() THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF s.status = 'settled' THEN RAISE EXCEPTION 'Already settled'; END IF;

  SELECT * INTO c FROM public.chargers WHERE id = s.charger_id;

  cost := COALESCE(s.final_cost, s.total_cost, ROUND(s.live_kwh * c.price_per_kwh));
  fee := ROUND(cost * 0.10);
  payout := cost - fee;

  SELECT balance INTO driver_bal FROM public.wallets WHERE user_id = s.driver_id FOR UPDATE;
  IF driver_bal IS NULL THEN
    INSERT INTO public.wallets (user_id, balance, currency) VALUES (s.driver_id, 0, s.currency);
    driver_bal := 0;
  END IF;
  IF driver_bal < cost THEN RAISE EXCEPTION 'Insufficient funds: need %, have %', cost, driver_bal; END IF;

  -- Debit driver
  UPDATE public.wallets SET balance = balance - cost, updated_at = now() WHERE user_id = s.driver_id;
  INSERT INTO public.wallet_transactions (user_id, amount, currency, description, kind)
    VALUES (s.driver_id, -cost, s.currency, 'Charging session '||s.id, 'debit');

  -- Credit host
  INSERT INTO public.wallets (user_id, balance, currency)
    VALUES (c.host_id, payout, s.currency)
    ON CONFLICT (user_id) DO UPDATE SET balance = public.wallets.balance + payout, updated_at = now();
  INSERT INTO public.wallet_transactions (user_id, amount, currency, description, kind)
    VALUES (c.host_id, payout, s.currency, 'Payout session '||s.id||' (fee 10%)', 'credit');

  -- Record payment
  INSERT INTO public.payments (session_id, user_id, amount, currency, provider, status)
    VALUES (s.id, s.driver_id, cost, s.currency, 'wallet_sim', 'succeeded');

  -- Update session
  UPDATE public.charging_sessions
    SET status = 'settled', final_cost = cost, ended_at = COALESCE(ended_at, now()), total_cost = cost
    WHERE id = _session_id;

  -- Update reservation
  IF s.reservation_id IS NOT NULL THEN
    UPDATE public.reservations SET status = 'completed' WHERE id = s.reservation_id;
  END IF;

  -- Bump charger stats
  UPDATE public.chargers SET total_sessions = total_sessions + 1, updated_at = now() WHERE id = c.id;

  RETURN jsonb_build_object('cost', cost, 'fee', fee, 'payout', payout, 'currency', s.currency);
END;
$$;

GRANT EXECUTE ON FUNCTION public.simulate_payment(uuid) TO authenticated;

-- ============ SEED HELPER ============
CREATE OR REPLACE FUNCTION public.seed_demo_chargers()
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  cnt int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  -- Grant host role if not already
  INSERT INTO public.user_roles (user_id, role) VALUES (uid, 'host') ON CONFLICT DO NOTHING;

  SELECT count(*) INTO cnt FROM public.chargers WHERE host_id = uid;
  IF cnt > 0 THEN RETURN 0; END IF;

  INSERT INTO public.chargers (host_id, name, description, address, city, country, latitude, longitude, connector, power_kw, price_per_kwh, currency, visibility, is_available, rating)
  VALUES
    (uid, 'Hub Providencia', 'Estación DC rápida en el corazón de Providencia', 'Av. Providencia 1234', 'Santiago', 'CL', -33.4269, -70.6122, 'ccs', 150, 320, 'CLP', 'public', true, 4.7),
    (uid, 'Costanera Center EV', 'Cargadores en subterráneo del mall', 'Av. Andrés Bello 2425', 'Santiago', 'CL', -33.4172, -70.6060, 'ccs', 120, 300, 'CLP', 'public', true, 4.5),
    (uid, 'Vitacura Fast', 'Estación 22 kW en zona residencial', 'Av. Vitacura 4500', 'Santiago', 'CL', -33.3960, -70.5760, 'type2', 22, 180, 'CLP', 'public', true, 4.3),
    (uid, 'Las Condes Plaza', 'Punto de carga en estacionamiento comercial', 'Av. Apoquindo 6410', 'Santiago', 'CL', -33.4090, -70.5670, 'ccs', 50, 250, 'CLP', 'public', false, 4.1),
    (uid, 'Ñuñoa Community', 'Cargador vecinal de comunidad', 'Av. Irarrázaval 3500', 'Santiago', 'CL', -33.4560, -70.5980, 'type2', 11, 150, 'CLP', 'public', true, 4.6),
    (uid, 'Aeropuerto SCL', 'Estación DC en terminal', 'Aeropuerto AMB', 'Santiago', 'CL', -33.3930, -70.7858, 'chademo', 100, 340, 'CLP', 'public', true, 4.8);

  RETURN 6;
END;
$$;

GRANT EXECUTE ON FUNCTION public.seed_demo_chargers() TO authenticated;

-- ============ REALTIME ============
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.reservations;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.charging_sessions;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
