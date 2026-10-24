CREATE TABLE public.account_intents (
 user_id uuid PRIMARY KEY,
 intent text NOT NULL CHECK (intent IN ('driver','host','both')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.account_intents TO service_role;
REVOKE ALL ON public.account_intents FROM anon, authenticated;
ALTER TABLE public.account_intents ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.account_intents IS 'Server-only account intent; preferences do not confer roles.';
REVOKE INSERT ON public.user_roles FROM anon, authenticated;
REVOKE INSERT ON public.chargers FROM anon, authenticated;
CREATE OR REPLACE FUNCTION public.assign_submitted_charger_host()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.host_id IS NOT NULL THEN
  INSERT INTO public.user_roles(user_id,role) VALUES (NEW.host_id,'host') ON CONFLICT(user_id,role) DO NOTHING;
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.assign_submitted_charger_host() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_submitted_charger_host() TO service_role;
CREATE TRIGGER assign_submitted_charger_host AFTER INSERT ON public.chargers FOR EACH ROW EXECUTE FUNCTION public.assign_submitted_charger_host();