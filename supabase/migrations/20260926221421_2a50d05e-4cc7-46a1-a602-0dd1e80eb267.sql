DROP FUNCTION IF EXISTS public.simulate_payment(uuid);

CREATE OR REPLACE FUNCTION public.settle_session(_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  s public.charging_sessions%ROWTYPE;
  c public.chargers%ROWTYPE;
  bal numeric;
  cost numeric;
  fee numeric;
  payout numeric;
  cur text;
  prev record;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO s FROM public.charging_sessions WHERE id = _session_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Session not found'; END IF;
  IF s.driver_id <> uid THEN RAISE EXCEPTION 'Not authorized'; END IF;

  SELECT * INTO c FROM public.chargers WHERE id = s.charger_id FOR UPDATE;
  IF NOT FOUND OR c.host_id IS NULL THEN RAISE EXCEPTION 'Charger has no host'; END IF;

  cur := COALESCE(s.currency, c.currency, 'USD');

  IF s.status = 'settled' THEN
    SELECT amount INTO prev FROM public.payments
      WHERE session_id = s.id AND status = 'succeeded' ORDER BY created_at LIMIT 1;
    cost := COALESCE(prev.amount, s.final_cost, 0);
    fee := ROUND(cost * 0.10, 2);
    RETURN jsonb_build_object('cost', cost, 'fee', fee, 'payout', cost - fee, 'currency', cur, 'already_settled', true);
  END IF;
  IF s.status <> 'stopped' THEN RAISE EXCEPTION 'Session must be stopped before payment'; END IF;

  cost := ROUND(COALESCE(s.live_kwh, 0) * c.price_per_kwh, 2);
  fee := ROUND(cost * 0.10, 2);
  payout := cost - fee;

  SELECT balance INTO bal FROM public.wallets WHERE user_id = uid FOR UPDATE;
  IF bal IS NULL THEN RAISE EXCEPTION 'Wallet not found'; END IF;
  IF bal < cost THEN RAISE EXCEPTION 'Insufficient funds: need %, have %', cost, bal; END IF;

  UPDATE public.wallets SET balance = balance - cost, updated_at = now() WHERE user_id = uid;
  INSERT INTO public.wallet_transactions (user_id, amount, currency, description, kind)
    VALUES (uid, -cost, cur, 'Charging session ' || s.id, 'debit');

  INSERT INTO public.wallets (user_id, balance, currency) VALUES (c.host_id, payout, cur)
    ON CONFLICT (user_id) DO UPDATE SET balance = public.wallets.balance + EXCLUDED.balance, updated_at = now();
  INSERT INTO public.wallet_transactions (user_id, amount, currency, description, kind)
    VALUES (c.host_id, payout, cur, 'Payout session ' || s.id || ' (fee 10%)', 'credit');

  INSERT INTO public.payments (session_id, user_id, amount, currency, provider, status)
    VALUES (s.id, uid, cost, cur, 'wallet_sim', 'succeeded');

  UPDATE public.charging_sessions
    SET status = 'settled', final_cost = cost, total_cost = cost, ended_at = COALESCE(ended_at, now())
    WHERE id = s.id;

  IF s.reservation_id IS NOT NULL THEN
    UPDATE public.reservations SET status = 'completed' WHERE id = s.reservation_id;
  END IF;

  UPDATE public.chargers SET total_sessions = COALESCE(total_sessions, 0) + 1 WHERE id = c.id;

  RETURN jsonb_build_object('cost', cost, 'fee', fee, 'payout', payout, 'currency', cur);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.settle_session(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.settle_session(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.seed_demo_chargers() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION private.can_review_session(uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_review_session(uuid, text, uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, service_role;