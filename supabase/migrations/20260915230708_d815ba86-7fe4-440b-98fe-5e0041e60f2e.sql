DO $$
DECLARE
  demo_host uuid;
  ids uuid[];
BEGIN
  SELECT array_agg(id) INTO ids FROM public.chargers WHERE country = 'CL';

  IF ids IS NOT NULL THEN
    SELECT host_id INTO demo_host FROM public.chargers WHERE id = ANY(ids) AND host_id IS NOT NULL LIMIT 1;

    DELETE FROM public.payments WHERE session_id IN (SELECT id FROM public.charging_sessions WHERE charger_id = ANY(ids));
    DELETE FROM public.reviews WHERE charger_id = ANY(ids);
    DELETE FROM public.charging_sessions WHERE charger_id = ANY(ids);
    DELETE FROM public.reservations WHERE charger_id = ANY(ids);
    DELETE FROM public.favorites WHERE charger_id = ANY(ids);
    DELETE FROM public.chargers WHERE id = ANY(ids);
  END IF;

  IF demo_host IS NULL THEN
    SELECT host_id INTO demo_host FROM public.chargers WHERE host_id IS NOT NULL LIMIT 1;
  END IF;
  IF demo_host IS NULL THEN
    SELECT id INTO demo_host FROM auth.users ORDER BY created_at LIMIT 1;
  END IF;

  IF demo_host IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.chargers WHERE country = 'LB') THEN
    INSERT INTO public.chargers (host_id, name, description, address, city, country, latitude, longitude, connector, power_kw, price_per_kwh, currency, visibility, is_available, rating)
    VALUES
      (demo_host, 'Beirut Downtown Hub', 'Fast DC station in Beirut Central District, open 24/7.', 'Weygand Street, Beirut Central District', 'Beirut', 'LB', 33.8959, 35.5044, 'ccs', 150, 0.55, 'USD', 'public', true, 4.7),
      (demo_host, 'Hamra Street EV', 'Street-level chargers next to the Hamra shopping strip.', 'Hamra Street 120', 'Beirut', 'LB', 33.8959, 35.4797, 'type2', 22, 0.38, 'USD', 'public', true, 4.5),
      (demo_host, 'Achrafieh Garage', 'Two dedicated EV bays inside a residential parking garage.', 'Sassine Square, Achrafieh', 'Beirut', 'LB', 33.8869, 35.5205, 'ccs', 50, 0.45, 'USD', 'public', true, 4.3),
      (demo_host, 'Tripoli Port Station', 'DC charging near the port, ideal before the coastal highway.', 'Port Road, El Mina', 'Tripoli', 'LB', 34.4498, 35.8183, 'chademo', 100, 0.50, 'USD', 'public', true, 4.4),
      (demo_host, 'Sidon Seafront', 'Community charger on the Sidon corniche, steps from the sea castle.', 'Corniche Saida', 'Sidon', 'LB', 33.5606, 35.3689, 'type2', 11, 0.32, 'USD', 'public', true, 4.6),
      (demo_host, 'Beirut Airport BEY', 'DC station at the terminal parking, perfect before a long trip.', 'Beirut-Rafic Hariri International Airport', 'Beirut', 'LB', 33.8209, 35.4884, 'ccs', 120, 0.60, 'USD', 'public', true, 4.8);
  END IF;
END $$;

UPDATE public.wallets SET currency = 'USD', balance = LEAST(balance, 100) WHERE currency = 'CLP';
UPDATE public.wallet_transactions SET currency = 'USD' WHERE currency = 'CLP';
UPDATE public.profiles SET country = 'LB' WHERE country IS DISTINCT FROM 'LB';
UPDATE public.profiles SET preferred_language = 'ar' WHERE preferred_language NOT IN ('ar','en') OR preferred_language IS NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, full_name, preferred_language, country)
    VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)), COALESCE(NEW.raw_user_meta_data->>'preferred_language','ar'), 'LB');
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'driver') ON CONFLICT DO NOTHING;
  INSERT INTO public.wallets (user_id, balance, currency) VALUES (NEW.id, 100, 'USD') ON CONFLICT DO NOTHING;
  INSERT INTO public.wallet_transactions (user_id, amount, currency, description, kind)
    VALUES (NEW.id, 100, 'USD', 'Welcome credit', 'credit');
  RETURN NEW;
END; $function$;

CREATE OR REPLACE FUNCTION public.seed_demo_chargers()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  cnt int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (uid, 'host') ON CONFLICT DO NOTHING;

  SELECT count(*) INTO cnt FROM public.chargers WHERE host_id = uid;
  IF cnt > 0 THEN RETURN 0; END IF;

  INSERT INTO public.chargers (host_id, name, description, address, city, country, latitude, longitude, connector, power_kw, price_per_kwh, currency, visibility, is_available, rating)
  VALUES
    (uid, 'Beirut Downtown Hub', 'Fast DC station in Beirut Central District, open 24/7.', 'Weygand Street, Beirut Central District', 'Beirut', 'LB', 33.8959, 35.5044, 'ccs', 150, 0.55, 'USD', 'public', true, 4.7),
    (uid, 'Hamra Street EV', 'Street-level chargers next to the Hamra shopping strip.', 'Hamra Street 120', 'Beirut', 'LB', 33.8959, 35.4797, 'type2', 22, 0.38, 'USD', 'public', true, 4.5),
    (uid, 'Achrafieh Garage', 'Two dedicated EV bays inside a residential parking garage.', 'Sassine Square, Achrafieh', 'Beirut', 'LB', 33.8869, 35.5205, 'ccs', 50, 0.45, 'USD', 'public', true, 4.3),
    (uid, 'Tripoli Port Station', 'DC charging near the port, ideal before the coastal highway.', 'Port Road, El Mina', 'Tripoli', 'LB', 34.4498, 35.8183, 'chademo', 100, 0.50, 'USD', 'public', true, 4.4),
    (uid, 'Sidon Seafront', 'Community charger on the Sidon corniche, steps from the sea castle.', 'Corniche Saida', 'Sidon', 'LB', 33.5606, 35.3689, 'type2', 11, 0.32, 'USD', 'public', true, 4.6),
    (uid, 'Beirut Airport BEY', 'DC station at the terminal parking, perfect before a long trip.', 'Beirut-Rafic Hariri International Airport', 'Beirut', 'LB', 33.8209, 35.4884, 'ccs', 120, 0.60, 'USD', 'public', true, 4.8);

  RETURN 6;
END;
$function$;