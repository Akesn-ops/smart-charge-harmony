CREATE TABLE public.countries (
 code text PRIMARY KEY,
 names jsonb NOT NULL,
 is_open boolean NOT NULL DEFAULT false,
 languages text[] NOT NULL,
 default_language text NOT NULL,
 currency text NOT NULL,
 payment_methods text[] NOT NULL DEFAULT '{}',
 map_center jsonb NOT NULL,
 map_zoom numeric NOT NULL DEFAULT 10,
 search_bbox jsonb NOT NULL,
 mapbox_country_filter text NOT NULL,
 support_whatsapp text NOT NULL DEFAULT '',
 secondary_currency jsonb,
 cities jsonb NOT NULL DEFAULT '[]',
 platform_fee_rate numeric NOT NULL DEFAULT 0,
 avg_price_per_kwh numeric NOT NULL DEFAULT 0,
 CHECK (code ~ '^[A-Z]{2}$'),
 CHECK (default_language = ANY(languages)),
 CHECK (platform_fee_rate BETWEEN 0 AND 1)
);
REVOKE ALL ON public.countries FROM anon, authenticated;
GRANT SELECT ON public.countries TO authenticated;
GRANT ALL ON public.countries TO service_role;
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated country settings" ON public.countries FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
INSERT INTO public.countries(code,names,is_open,languages,default_language,currency,payment_methods,map_center,map_zoom,search_bbox,mapbox_country_filter,support_whatsapp,secondary_currency,cities,platform_fee_rate,avg_price_per_kwh) VALUES
('LB','{"ar":"لبنان","en":"Lebanon","fr":"Liban"}',true,ARRAY['ar','en','fr'],'ar','USD',ARRAY['cash','whish','omt','bank_transfer'],'[33.8938,35.5018]',12,'[35.1,33.05,36.63,34.7]','lb','96171790860','{"code":"LBP","ratePerPrimary":89500}','[{"name":"Beirut","coords":[33.8938,35.5018]},{"name":"Tripoli","coords":[34.4367,35.8497]},{"name":"Sidon","coords":[33.5571,35.3729]},{"name":"Jounieh","coords":[33.9808,35.6178]},{"name":"Byblos (Jbeil)","coords":[34.123,35.6519]},{"name":"Batroun","coords":[34.2553,35.6581]},{"name":"Zahle","coords":[33.8463,35.902]},{"name":"Chtoura","coords":[33.8189,35.8517]},{"name":"Baalbek","coords":[34.0047,36.211]},{"name":"Tyre (Sour)","coords":[33.2705,35.2038]},{"name":"Nabatieh","coords":[33.3772,35.4836]},{"name":"Aley","coords":[33.8106,35.5972]},{"name":"Halba","coords":[34.5428,36.0797]},{"name":"Bint Jbeil","coords":[33.1208,35.4331]}]',0,0.45),
('MA','{"ar":"المغرب","en":"Morocco","fr":"Maroc"}',false,ARRAY['ar','fr','en'],'ar','MAD',ARRAY['cash','bank_transfer'],'[33.5731,-7.5898]',10,'[-13.2,27.6,-0.9,35.95]','ma','',NULL,'[]',0,0),
('CL','{"ar":"تشيلي","en":"Chile","fr":"Chili","es":"Chile"}',false,ARRAY['es','en'],'es','CLP',ARRAY['cash','bank_transfer'],'[-33.4489,-70.6693]',10,'[-76,-56,-66,-17.4]','cl','',NULL,'[]',0,0);
ALTER TABLE public.profiles ADD COLUMN country_confirmed_at timestamptz;
CREATE FUNCTION public.country_catalog() RETURNS SETOF public.countries LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT * FROM public.countries ORDER BY code $$;
REVOKE ALL ON FUNCTION public.country_catalog() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.country_catalog() TO anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION public.guard_reservation_power() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.chargers;
BEGIN
 SELECT * INTO c FROM public.chargers WHERE id=NEW.charger_id FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.countries WHERE code=c.country AND is_open) OR c.approval_status <> 'approved' OR NOT c.is_available THEN RAISE EXCEPTION 'Charger is not available for new reservations'; END IF;
 IF EXISTS(SELECT 1 FROM public.charger_power_status WHERE charger_id=NEW.charger_id AND status='no_power') THEN RAISE EXCEPTION 'charger_no_power'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.report_charger_power(_charger_id uuid,_host_id uuid,_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.chargers; previous_status text;
BEGIN
 SELECT * INTO c FROM public.chargers WHERE id=_charger_id FOR UPDATE;
 IF NOT FOUND OR c.host_id IS DISTINCT FROM _host_id OR NOT EXISTS(SELECT 1 FROM public.countries WHERE code=c.country AND is_open) THEN RAISE EXCEPTION 'Not authorized'; END IF;
 IF _status NOT IN ('mains','generator','no_power') OR _status IS NULL THEN RAISE EXCEPTION 'Invalid power status'; END IF;
 SELECT status INTO previous_status FROM public.charger_power_status WHERE charger_id=_charger_id;
 INSERT INTO public.charger_power_status(charger_id,status) VALUES (_charger_id,_status) ON CONFLICT(charger_id) DO UPDATE SET status=EXCLUDED.status, changed_at=CASE WHEN charger_power_status.status IS DISTINCT FROM EXCLUDED.status THEN now() ELSE charger_power_status.changed_at END, reported_at=now();
 IF _status='no_power' AND previous_status IS DISTINCT FROM 'no_power' THEN
 INSERT INTO public.power_notifications(user_id,charger_id,reservation_id,charger_name) SELECT driver_id,_charger_id,id,c.name FROM public.reservations WHERE charger_id=_charger_id AND status IN ('pending','confirmed','checked_in','in_progress') AND (end_at>now() OR status IN ('checked_in','in_progress'));
 END IF;
END $$;