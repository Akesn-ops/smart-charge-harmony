ALTER TABLE public.countries ADD COLUMN wallet_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE public.charging_sessions ADD COLUMN payment_method text;
ALTER TABLE public.wallet_transactions ADD COLUMN session_id uuid REFERENCES public.charging_sessions(id);
CREATE TABLE public.charger_payment_methods (
 charger_id uuid PRIMARY KEY REFERENCES public.chargers(id) ON DELETE CASCADE,
 methods text[] NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.charger_payment_methods FROM anon, authenticated;
GRANT SELECT ON public.charger_payment_methods TO authenticated;
GRANT ALL ON public.charger_payment_methods TO service_role;
ALTER TABLE public.charger_payment_methods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visible charger payment choices" ON public.charger_payment_methods FOR SELECT TO authenticated USING (
 EXISTS(SELECT 1 FROM public.chargers c WHERE c.id=charger_id AND (c.host_id=auth.uid() OR (c.approval_status='approved' AND c.visibility='public')))
 OR EXISTS(SELECT 1 FROM public.charging_sessions s WHERE s.charger_id=charger_payment_methods.charger_id AND s.driver_id=auth.uid())
 OR public.has_role(auth.uid(),'admin')
);
INSERT INTO public.charger_payment_methods(charger_id,methods)
SELECT c.id,coalesce(h.methods,'{}'::text[]) FROM public.chargers c LEFT JOIN public.host_payment_methods h ON h.host_id=c.host_id;
COMMENT ON TABLE public.host_payment_methods IS 'DEPRECATED: preserved historical host defaults; accepted methods now belong to charger_payment_methods.';
CREATE OR REPLACE FUNCTION public.country_catalog() RETURNS SETOF public.countries LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT code,names,is_open,languages,default_language,
 CASE WHEN auth.uid() IS NOT NULL THEN currency ELSE 'USD' END,
 CASE WHEN auth.uid() IS NOT NULL THEN payment_methods ELSE ARRAY[]::text[] END,
 CASE WHEN auth.uid() IS NOT NULL THEN map_center ELSE '[0,0]'::jsonb END,
 CASE WHEN auth.uid() IS NOT NULL THEN map_zoom ELSE 1 END,
 CASE WHEN auth.uid() IS NOT NULL THEN search_bbox ELSE '[-180,-90,180,90]'::jsonb END,
 mapbox_country_filter,CASE WHEN auth.uid() IS NOT NULL THEN support_whatsapp ELSE '' END,
 CASE WHEN auth.uid() IS NOT NULL THEN secondary_currency ELSE NULL END,
 CASE WHEN auth.uid() IS NOT NULL THEN cities ELSE '[]'::jsonb END,
 CASE WHEN auth.uid() IS NOT NULL THEN platform_fee_rate ELSE 0 END,
 CASE WHEN auth.uid() IS NOT NULL THEN avg_price_per_kwh ELSE 0 END,
 CASE WHEN auth.uid() IS NOT NULL THEN wallet_enabled ELSE false END
 FROM public.countries ORDER BY code
$$;
CREATE FUNCTION public.settle_session_method(_session_id uuid,_actor_id uuid,_method text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
 IF _method IS NULL OR NOT EXISTS(SELECT 1 FROM public.charger_payment_methods WHERE charger_id=c.id AND _method=ANY(methods)) THEN RAISE EXCEPTION 'Select a payment method accepted by this charger'; END IF;
 IF _method='wallet' THEN
  IF NOT country.wallet_enabled THEN RAISE EXCEPTION 'In-app wallet is coming soon'; END IF;
 ELSE
  IF NOT (_method=ANY(country.payment_methods)) THEN RAISE EXCEPTION 'Payment method not offered in this country'; END IF;
  result:=public.settle_session(s.id,_actor_id,country.platform_fee_rate);
  UPDATE public.charging_sessions SET payment_method=_method WHERE id=s.id;
  UPDATE public.wallet_transactions SET session_id=s.id WHERE user_id=c.host_id AND session_id IS NULL AND description LIKE 'Payout session '||s.id::text||' %';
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
REVOKE ALL ON FUNCTION public.settle_session_method(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.settle_session_method(uuid,uuid,text) TO service_role;