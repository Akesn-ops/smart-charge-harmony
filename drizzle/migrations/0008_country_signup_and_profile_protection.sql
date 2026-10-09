CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE selected public.countries; chosen text; lang text;
BEGIN
 chosen := COALESCE(NEW.raw_user_meta_data->>'country','LB');
 SELECT * INTO selected FROM public.countries WHERE code=chosen;
 IF NOT FOUND THEN SELECT * INTO selected FROM public.countries WHERE code='LB'; END IF;
 lang := NEW.raw_user_meta_data->>'preferred_language';
 IF lang IS NULL OR NOT (lang=ANY(selected.languages)) THEN lang:=selected.default_language; END IF;
 BEGIN
 INSERT INTO public.profiles(id,full_name,preferred_language,country,country_confirmed_at) VALUES (NEW.id,COALESCE(NEW.raw_user_meta_data->>'full_name',split_part(NEW.email,'@',1)),lang,selected.code,CASE WHEN NEW.raw_user_meta_data->>'country_confirmed'='true' THEN now() ELSE NULL END) ON CONFLICT(id) DO NOTHING;
 EXCEPTION WHEN OTHERS THEN RAISE WARNING 'handle_new_user profile: %',SQLERRM; END;
 BEGIN
 INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'driver') ON CONFLICT DO NOTHING;
 EXCEPTION WHEN OTHERS THEN RAISE WARNING 'handle_new_user role: %',SQLERRM; END;
 BEGIN
 INSERT INTO public.wallets(user_id,balance,currency) VALUES(NEW.id,0,selected.currency) ON CONFLICT DO NOTHING;
 EXCEPTION WHEN OTHERS THEN RAISE WARNING 'handle_new_user wallet: %',SQLERRM; END;
 RETURN NEW;
END $$;
CREATE FUNCTION public.protect_profile_country() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF current_user IN ('authenticated','anon') AND (NEW.country IS DISTINCT FROM OLD.country OR NEW.country_confirmed_at IS DISTINCT FROM OLD.country_confirmed_at) THEN RAISE EXCEPTION 'Country confirmation must use the secure server function'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protect_profile_country_fields BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_profile_country();