ALTER TABLE public.chargers
  ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid;
UPDATE public.chargers SET approval_status = 'approved', reviewed_at = now() WHERE approval_status = 'pending';
ALTER TABLE public.chargers ADD CONSTRAINT chargers_approval_status_check CHECK (approval_status IN ('pending','approved','rejected'));
ALTER TABLE public.chargers ADD CONSTRAINT chargers_pending_needs_photo CHECK (approval_status <> 'pending' OR (photo_url IS NOT NULL AND length(photo_url) > 0));

-- Clients may read the approval state, never write it.
GRANT SELECT (approval_status, rejection_reason, reviewed_at) ON public.chargers TO anon, authenticated;
REVOKE INSERT ON public.chargers FROM authenticated, anon;
GRANT INSERT (host_id, name, description, address, city, country, latitude, longitude, connector, power_kw, price_per_kwh, currency, visibility, is_available, photo_url) ON public.chargers TO authenticated;

-- Visibility enforced in RLS.
DROP POLICY IF EXISTS "public chargers viewable by all" ON public.chargers;
CREATE POLICY "approved public chargers viewable by all" ON public.chargers FOR SELECT TO anon, authenticated
  USING (visibility = 'public' AND approval_status = 'approved');
CREATE POLICY "hosts and admins see own or all chargers" ON public.chargers FOR SELECT TO authenticated
  USING (host_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- French
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_preferred_language_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_preferred_language_check CHECK (preferred_language IN ('ar','en','fr'));
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  BEGIN
    INSERT INTO public.profiles (id, full_name, preferred_language, country)
      VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)),
              CASE WHEN NEW.raw_user_meta_data->>'preferred_language' IN ('ar','en','fr') THEN NEW.raw_user_meta_data->>'preferred_language' ELSE 'ar' END, 'LB')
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