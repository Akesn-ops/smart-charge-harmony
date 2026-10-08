-- 1. No welcome credit for new accounts
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  BEGIN
    INSERT INTO public.profiles (id, full_name, preferred_language, country)
      VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)),
              CASE WHEN NEW.raw_user_meta_data->>'preferred_language' IN ('ar','en') THEN NEW.raw_user_meta_data->>'preferred_language' ELSE 'ar' END, 'LB')
      ON CONFLICT (id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN RAISE WARNING 'handle_new_user profile: %', SQLERRM; END;
  BEGIN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'driver') ON CONFLICT DO NOTHING;
  EXCEPTION WHEN OTHERS THEN RAISE WARNING 'handle_new_user role: %', SQLERRM; END;
  BEGIN
    INSERT INTO public.wallets (user_id, balance, currency) VALUES (NEW.id, 0, 'USD') ON CONFLICT DO NOTHING;
  EXCEPTION WHEN OTHERS THEN RAISE WARNING 'handle_new_user wallet: %', SQLERRM; END;
  RETURN NEW;
END; $function$;

-- 3. Host meter reading
ALTER TABLE public.charging_sessions
  ADD COLUMN IF NOT EXISTS metered_kwh numeric,
  ADD COLUMN IF NOT EXISTS metered_at timestamptz,
  ADD COLUMN IF NOT EXISTS metered_by uuid;

-- 4. Offline settlement (replaces wallet settlement). Server-only; fee rate comes from app config.
DROP FUNCTION IF EXISTS public.settle_session(uuid);
CREATE OR REPLACE FUNCTION public.settle_session(_session_id uuid, _host_id uuid, _fee_rate numeric)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  s public.charging_sessions%ROWTYPE;
  c public.chargers%ROWTYPE;
  cost numeric; fee numeric; payout numeric; cur text; prev record;
BEGIN
  IF _fee_rate IS NULL OR _fee_rate < 0 OR _fee_rate > 1 THEN RAISE EXCEPTION 'Invalid fee rate'; END IF;
  SELECT * INTO s FROM public.charging_sessions WHERE id = _session_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Session not found'; END IF;
  SELECT * INTO c FROM public.chargers WHERE id = s.charger_id FOR UPDATE;
  IF NOT FOUND OR c.host_id IS DISTINCT FROM _host_id THEN RAISE EXCEPTION 'Not authorized'; END IF;
  cur := COALESCE(s.currency, c.currency, 'USD');

  IF s.status = 'settled' THEN
    SELECT amount INTO prev FROM public.payments WHERE session_id = s.id AND status = 'succeeded' ORDER BY created_at LIMIT 1;
    cost := COALESCE(prev.amount, s.final_cost, 0);
    fee := ROUND(cost * _fee_rate, 2);
    RETURN jsonb_build_object('cost', cost, 'fee', fee, 'payout', cost - fee, 'currency', cur, 'already_settled', true);
  END IF;
  IF s.status <> 'awaiting_payment' OR s.metered_kwh IS NULL THEN
    RAISE EXCEPTION 'The host must enter the meter reading first';
  END IF;

  cost := ROUND(s.metered_kwh * c.price_per_kwh, 2);
  fee := ROUND(cost * _fee_rate, 2);
  payout := cost - fee;

  -- Money changed hands outside the app: record it, move no wallet balance.
  INSERT INTO public.payments (session_id, user_id, amount, currency, provider, status)
    VALUES (s.id, s.driver_id, cost, cur, 'offline', 'succeeded');
  INSERT INTO public.wallet_transactions (user_id, amount, currency, description, kind)
    VALUES (c.host_id, payout, cur, 'Payout session ' || s.id || ' (paid offline, fee ' || ROUND(_fee_rate * 100, 2) || '%)', 'credit');

  UPDATE public.charging_sessions
    SET status = 'settled', final_cost = cost, total_cost = cost, kwh_delivered = s.metered_kwh, ended_at = COALESCE(ended_at, now())
    WHERE id = s.id;
  IF s.reservation_id IS NOT NULL THEN
    UPDATE public.reservations SET status = 'completed' WHERE id = s.reservation_id;
  END IF;
  UPDATE public.chargers SET total_sessions = COALESCE(total_sessions, 0) + 1 WHERE id = c.id;

  RETURN jsonb_build_object('cost', cost, 'fee', fee, 'payout', payout, 'currency', cur);
END; $function$;
REVOKE EXECUTE ON FUNCTION public.settle_session(uuid, uuid, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_session(uuid, uuid, numeric) TO service_role;