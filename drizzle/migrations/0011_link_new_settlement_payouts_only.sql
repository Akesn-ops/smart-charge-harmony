CREATE OR REPLACE FUNCTION public.settle_session(_session_id uuid, _host_id uuid, _fee_rate numeric)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.charging_sessions%ROWTYPE; c public.chargers%ROWTYPE; cost numeric; fee numeric; payout numeric; cur text; prev record;
BEGIN
 IF _fee_rate IS NULL OR _fee_rate<0 OR _fee_rate>1 THEN RAISE EXCEPTION 'Invalid fee rate'; END IF;
 SELECT * INTO s FROM public.charging_sessions WHERE id=_session_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Session not found'; END IF;
 SELECT * INTO c FROM public.chargers WHERE id=s.charger_id FOR UPDATE;
 IF NOT FOUND OR c.host_id IS DISTINCT FROM _host_id THEN RAISE EXCEPTION 'Not authorized'; END IF;
 cur:=coalesce(s.currency,c.currency,'USD');
 IF s.status='settled' THEN
  SELECT amount INTO prev FROM public.payments WHERE session_id=s.id AND status='succeeded' ORDER BY created_at LIMIT 1;
  cost:=coalesce(prev.amount,s.final_cost,0); fee:=round(cost*_fee_rate,2);
  RETURN jsonb_build_object('cost',cost,'fee',fee,'payout',cost-fee,'currency',cur,'already_settled',true);
 END IF;
 IF s.status<>'awaiting_payment' OR s.metered_kwh IS NULL THEN RAISE EXCEPTION 'The host must enter the meter reading first'; END IF;
 cost:=round(s.metered_kwh*c.price_per_kwh,2); fee:=round(cost*_fee_rate,2); payout:=cost-fee;
 INSERT INTO public.payments(session_id,user_id,amount,currency,provider,status) VALUES(s.id,s.driver_id,cost,cur,'offline','succeeded');
 INSERT INTO public.wallet_transactions(user_id,amount,currency,description,kind,session_id)
 VALUES(c.host_id,payout,cur,'Payout session '||s.id||' (paid offline, fee '||round(_fee_rate*100,2)||'%)','credit',s.id);
 UPDATE public.charging_sessions SET status='settled',final_cost=cost,total_cost=cost,kwh_delivered=s.metered_kwh,ended_at=coalesce(ended_at,now()) WHERE id=s.id;
 IF s.reservation_id IS NOT NULL THEN UPDATE public.reservations SET status='completed' WHERE id=s.reservation_id; END IF;
 UPDATE public.chargers SET total_sessions=coalesce(total_sessions,0)+1 WHERE id=c.id;
 RETURN jsonb_build_object('cost',cost,'fee',fee,'payout',payout,'currency',cur);
END $$;
CREATE OR REPLACE FUNCTION public.settle_session_method(_session_id uuid,_actor_id uuid,_method text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.charging_sessions%ROWTYPE; c public.chargers%ROWTYPE; country public.countries%ROWTYPE;
 cost numeric; fee numeric; payout numeric; dw public.wallets%ROWTYPE; hw public.wallets%ROWTYPE; result jsonb;
BEGIN
 SELECT * INTO s FROM public.charging_sessions WHERE id=_session_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Session not found'; END IF;
 SELECT * INTO c FROM public.chargers WHERE id=s.charger_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Charger not found'; END IF;
 IF _method='wallet' THEN
  IF s.driver_id IS DISTINCT FROM _actor_id THEN RAISE EXCEPTION 'Only the driver can authorize wallet payment'; END IF;
 ELSE
  IF c.host_id IS DISTINCT FROM _actor_id THEN RAISE EXCEPTION 'Only the charger owner can confirm payment'; END IF;
 END IF;
 IF s.status='settled' THEN
  IF coalesce(s.payment_method,'direct') IS DISTINCT FROM _method THEN RAISE EXCEPTION 'Session already paid using another method'; END IF;
  RETURN jsonb_build_object('cost',s.final_cost,'currency',s.currency,'already_settled',true);
 END IF;
 SELECT * INTO country FROM public.countries WHERE code=c.country FOR SHARE;
 IF NOT FOUND OR NOT country.is_open THEN RAISE EXCEPTION 'Country is not open'; END IF;
 PERFORM charger_id FROM public.charger_payment_methods WHERE charger_id=c.id FOR SHARE;
 IF _method IS NULL OR NOT EXISTS(SELECT 1 FROM public.charger_payment_methods WHERE charger_id=c.id AND _method=ANY(methods)) THEN RAISE EXCEPTION 'Select a payment method accepted by this charger'; END IF;
 IF _method='wallet' THEN
  IF NOT country.wallet_enabled THEN RAISE EXCEPTION 'In-app wallet is coming soon'; END IF;
 ELSE
  IF NOT (_method=ANY(country.payment_methods)) THEN RAISE EXCEPTION 'Payment method not offered in this country'; END IF;
  result:=public.settle_session(s.id,_actor_id,country.platform_fee_rate);
  UPDATE public.charging_sessions SET payment_method=_method WHERE id=s.id;
  RETURN result;
 END IF;
 IF s.status<>'awaiting_payment' OR s.metered_kwh IS NULL THEN RAISE EXCEPTION 'The host must enter the meter reading first'; END IF;
 IF s.driver_id=c.host_id THEN RAISE EXCEPTION 'Cannot pay your own charger'; END IF;
 IF s.currency<>country.currency OR s.currency<>c.currency THEN RAISE EXCEPTION 'Currency mismatch; no conversion is performed'; END IF;
 cost:=round(s.metered_kwh*c.price_per_kwh,2); fee:=round(cost*country.platform_fee_rate,2); payout:=cost-fee;
 IF cost<0 THEN RAISE EXCEPTION 'Invalid cost'; END IF;
 INSERT INTO public.wallets(user_id,balance,currency) VALUES(c.host_id,0,s.currency) ON CONFLICT(user_id) DO NOTHING;
 PERFORM user_id FROM public.wallets WHERE user_id IN (s.driver_id,c.host_id) ORDER BY user_id FOR UPDATE;
 SELECT * INTO dw FROM public.wallets WHERE user_id=s.driver_id;
 IF NOT FOUND OR dw.currency<>s.currency OR dw.balance<cost THEN RAISE EXCEPTION 'Insufficient wallet balance or currency mismatch'; END IF;
 SELECT * INTO hw FROM public.wallets WHERE user_id=c.host_id;
 IF hw.currency<>s.currency THEN RAISE EXCEPTION 'Host wallet currency mismatch'; END IF;
 UPDATE public.wallets SET balance=balance-cost,updated_at=now() WHERE user_id=s.driver_id;
 UPDATE public.wallets SET balance=balance+payout,updated_at=now() WHERE user_id=c.host_id;
 INSERT INTO public.payments(session_id,user_id,amount,currency,provider,status) VALUES(s.id,s.driver_id,cost,s.currency,'wallet','succeeded');
 INSERT INTO public.wallet_transactions(user_id,amount,currency,description,kind,session_id) VALUES
 (s.driver_id,-cost,s.currency,'Charging session '||s.id,'debit',s.id),
 (c.host_id,payout,s.currency,'Payout session '||s.id||' (wallet)','credit',s.id);
 UPDATE public.charging_sessions SET payment_method='wallet',status='settled',final_cost=cost,total_cost=cost,kwh_delivered=s.metered_kwh,ended_at=coalesce(ended_at,now()) WHERE id=s.id;
 IF s.reservation_id IS NOT NULL THEN UPDATE public.reservations SET status='completed' WHERE id=s.reservation_id; END IF;
 UPDATE public.chargers SET total_sessions=coalesce(total_sessions,0)+1 WHERE id=c.id;
 RETURN jsonb_build_object('cost',cost,'fee',fee,'payout',payout,'currency',s.currency);
END $$;