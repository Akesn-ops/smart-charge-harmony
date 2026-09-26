CREATE UNIQUE INDEX IF NOT EXISTS wallet_tx_one_welcome_per_user ON public.wallet_transactions (user_id) WHERE description = 'Welcome credit';

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  BEGIN
    INSERT INTO public.profiles (id, full_name, preferred_language, country)
      VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)), COALESCE(NEW.raw_user_meta_data->>'preferred_language','ar'), 'LB')
      ON CONFLICT (id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN RAISE WARNING 'handle_new_user profile: %', SQLERRM; END;
  BEGIN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'driver') ON CONFLICT DO NOTHING;
  EXCEPTION WHEN OTHERS THEN RAISE WARNING 'handle_new_user role: %', SQLERRM; END;
  BEGIN
    INSERT INTO public.wallets (user_id, balance, currency) VALUES (NEW.id, 100, 'USD') ON CONFLICT DO NOTHING;
    IF FOUND THEN
      INSERT INTO public.wallet_transactions (user_id, amount, currency, description, kind)
        VALUES (NEW.id, 100, 'USD', 'Welcome credit', 'credit') ON CONFLICT DO NOTHING;
    END IF;
  EXCEPTION WHEN OTHERS THEN RAISE WARNING 'handle_new_user wallet: %', SQLERRM; END;
  RETURN NEW;
END; $function$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill
INSERT INTO public.profiles (id, full_name, preferred_language, country)
  SELECT u.id, COALESCE(u.raw_user_meta_data->>'full_name', split_part(u.email,'@',1)), COALESCE(u.raw_user_meta_data->>'preferred_language','ar'), 'LB'
  FROM auth.users u ON CONFLICT (id) DO NOTHING;
INSERT INTO public.user_roles (user_id, role)
  SELECT u.id, 'driver' FROM auth.users u
  WHERE NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id AND r.role = 'driver');
WITH w AS (
  INSERT INTO public.wallets (user_id, balance, currency)
    SELECT u.id, 100, 'USD' FROM auth.users u ON CONFLICT (user_id) DO NOTHING
    RETURNING user_id)
INSERT INTO public.wallet_transactions (user_id, amount, currency, description, kind)
  SELECT user_id, 100, 'USD', 'Welcome credit', 'credit' FROM w ON CONFLICT DO NOTHING;