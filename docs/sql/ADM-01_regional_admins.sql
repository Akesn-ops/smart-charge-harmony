-- ADM-01 Regional admins + support routed by country.
-- Apply BEFORE merging the ADM-01 pull request. Safe to run twice.
--
-- Rule: an admin with no rows in admin_countries stays global (sees everything,
-- as today). An admin with rows sees only those countries. Nothing changes for
-- anyone until a row is inserted.

-- 1. Which countries each regional admin looks after (server only, no client access).
CREATE TABLE IF NOT EXISTS public.admin_countries (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  country text NOT NULL REFERENCES public.countries(code) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, country)
);
ALTER TABLE public.admin_countries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_countries FROM anon, authenticated;

-- 2. Internal check: is this user an admin for this country? (global admins: always)
CREATE OR REPLACE FUNCTION public.admin_for_country(_user uuid, _country text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.has_role(_user, 'admin')
     AND (NOT EXISTS (SELECT 1 FROM public.admin_countries a WHERE a.user_id = _user)
          OR EXISTS (SELECT 1 FROM public.admin_countries a WHERE a.user_id = _user AND a.country = _country))
$$;
REVOKE EXECUTE ON FUNCTION public.admin_for_country(uuid, text) FROM PUBLIC, anon, authenticated;

-- 3. RLS helper for the signed-in user only.
CREATE OR REPLACE FUNCTION public.is_admin_for_country(_country text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.admin_for_country(auth.uid(), _country)
$$;
REVOKE EXECUTE ON FUNCTION public.is_admin_for_country(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin_for_country(text) TO authenticated;

-- 4. What the app asks: {admin: bool, countries: null (global) | ["CL", ...]}
CREATE OR REPLACE FUNCTION public.my_admin_scope()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'admin', public.has_role(auth.uid(), 'admin'),
    'countries', (SELECT jsonb_agg(a.country ORDER BY a.country) FROM public.admin_countries a WHERE a.user_id = auth.uid())
  )
$$;
REVOKE EXECUTE ON FUNCTION public.my_admin_scope() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_admin_scope() TO authenticated, service_role;

-- 5. Support requests carry a country (charger's country, else the sender's profile country).
ALTER TABLE public.support_requests ADD COLUMN IF NOT EXISTS country text REFERENCES public.countries(code);
CREATE INDEX IF NOT EXISTS support_requests_country_idx ON public.support_requests(country);

UPDATE public.support_requests r
   SET country = COALESCE(
     (SELECT c.country FROM public.chargers c WHERE c.id = r.charger_id),
     (SELECT p.country FROM public.profiles p WHERE p.id = r.user_id))
 WHERE r.country IS NULL;

CREATE OR REPLACE FUNCTION public.support_request_set_country()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.country IS NULL THEN
    NEW.country := COALESCE(
      (SELECT c.country FROM public.chargers c WHERE c.id = NEW.charger_id),
      (SELECT p.country FROM public.profiles p WHERE p.id = NEW.user_id));
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.support_request_set_country() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS support_request_country ON public.support_requests;
CREATE TRIGGER support_request_country BEFORE INSERT ON public.support_requests
  FOR EACH ROW EXECUTE FUNCTION public.support_request_set_country();

-- 6. Notifications: pending chargers and new support go only to admins of that country.
--    (Same function as today; only the two admin INSERT ... SELECT lines change.)
CREATE OR REPLACE FUNCTION public.notify_app_event()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE owner_id uuid; recipient uuid; n_kind text; n_link text; n_params jsonb := '{}'::jsonb;
BEGIN
 IF TG_TABLE_NAME='reservations' THEN
  SELECT host_id INTO owner_id FROM public.chargers WHERE id=NEW.charger_id;
  IF TG_OP='INSERT' THEN n_kind:='booking';
  ELSIF NEW.status='cancelled' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.cancelled_by=NEW.driver_id THEN n_kind:='booking_cancelled';
  ELSE RETURN NEW; END IF;
  IF owner_id IS NOT NULL THEN INSERT INTO public.notifications(user_id,kind,text_key,link,charger_id,reservation_id) VALUES(owner_id,n_kind,'notifications.'||n_kind,'/host/reservations?notification='||NEW.id,NEW.charger_id,NEW.id); END IF;
 ELSIF TG_TABLE_NAME='chargers' THEN
  IF TG_OP='INSERT' THEN IF NEW.approval_status<>'pending' THEN RETURN NEW; END IF;
  ELSIF OLD.approval_status IS NOT DISTINCT FROM NEW.approval_status THEN RETURN NEW; END IF;
  IF NEW.approval_status='pending' THEN
   INSERT INTO public.notifications(user_id,kind,text_key,link,charger_id) SELECT user_id,'charger_pending','notifications.charger_pending','/admin/chargers?notification='||NEW.id,NEW.id FROM public.user_roles WHERE role='admin' AND public.admin_for_country(user_id, NEW.country);
  ELSIF NEW.approval_status IN ('approved','rejected') AND NEW.host_id IS NOT NULL THEN
   n_kind:='charger_'||NEW.approval_status;
   IF NEW.approval_status='rejected' THEN n_params:=jsonb_build_object('reason',public.notification_safe_reason(NEW.rejection_reason)); END IF;
   INSERT INTO public.notifications(user_id,kind,text_key,parameters,link,charger_id) VALUES(NEW.host_id,n_kind,'notifications.'||n_kind,n_params,'/host/chargers/'||NEW.id||'/edit',NEW.id);
  END IF;
 ELSIF TG_TABLE_NAME='charging_sessions' THEN
  IF NEW.status='awaiting_payment' AND NEW.metered_kwh IS NOT NULL AND NEW.final_cost IS NOT NULL AND (OLD.status IS DISTINCT FROM NEW.status OR OLD.metered_kwh IS DISTINCT FROM NEW.metered_kwh OR OLD.final_cost IS DISTINCT FROM NEW.final_cost) THEN
   INSERT INTO public.notifications(user_id,kind,text_key,link,charger_id,reservation_id) VALUES(NEW.driver_id,'payment_ready','notifications.payment_ready','/app/sessions/'||NEW.id||'/pay',NEW.charger_id,NEW.reservation_id);
  END IF;
 ELSIF TG_TABLE_NAME='support_requests' THEN
  INSERT INTO public.notifications(user_id,kind,text_key,link) SELECT user_id,'support_new','notifications.support_new','/admin/support?notification='||NEW.id FROM public.user_roles WHERE role='admin' AND public.admin_for_country(user_id, NEW.country);
 ELSIF TG_TABLE_NAME='support_replies' THEN
  IF NEW.is_admin AND public.has_role(NEW.author_id,'admin') THEN
   SELECT user_id INTO recipient FROM public.support_requests WHERE id=NEW.request_id;
   IF recipient IS NOT NULL THEN INSERT INTO public.notifications(user_id,kind,text_key,link) VALUES(recipient,'support_reply','notifications.support_reply','/app/support?notification='||NEW.request_id); END IF;
  END IF;
 END IF;
 RETURN NEW;
END $function$;

-- 7. Read policies: "admin" becomes "admin for that row's country".
ALTER POLICY "hosts and admins see own or all chargers" ON public.chargers
  USING ((host_id = auth.uid()) OR public.is_admin_for_country(country));

ALTER POLICY "own or admin read requests" ON public.support_requests
  USING ((user_id = auth.uid()) OR public.is_admin_for_country(country));

ALTER POLICY "own or admin read replies" ON public.support_replies
  USING (EXISTS (SELECT 1 FROM public.support_requests r
                 WHERE r.id = support_replies.request_id
                   AND ((r.user_id = auth.uid()) OR public.is_admin_for_country(r.country))));

ALTER POLICY "visible charger details" ON public.charger_details
  USING (EXISTS (SELECT 1 FROM public.chargers c
                 WHERE c.id = charger_details.charger_id
                   AND (((c.visibility = 'public'::charger_visibility) AND (c.approval_status = 'approved'))
                        OR (c.host_id = auth.uid()) OR public.is_admin_for_country(c.country))));

ALTER POLICY "reviews visible with charger" ON public.reviews
  USING ((author_id = auth.uid()) OR (target_user_id = auth.uid())
         OR EXISTS (SELECT 1 FROM public.chargers c
                    WHERE c.id = reviews.charger_id
                      AND (((c.visibility = 'public'::charger_visibility) AND (c.approval_status = 'approved'))
                           OR (c.host_id = auth.uid()) OR public.is_admin_for_country(c.country))));

ALTER POLICY "power visible with charger" ON public.charger_power_status
  USING (EXISTS (SELECT 1 FROM public.chargers c
                 WHERE c.id = charger_power_status.charger_id
                   AND (((c.visibility = 'public'::charger_visibility) AND (c.approval_status = 'approved'))
                        OR (c.host_id = auth.uid()) OR public.is_admin_for_country(c.country))));

ALTER POLICY "Visible charger payment choices" ON public.charger_payment_methods
  USING ((EXISTS (SELECT 1 FROM public.chargers c
                  WHERE c.id = charger_payment_methods.charger_id
                    AND ((c.host_id = auth.uid()) OR ((c.approval_status = 'approved') AND (c.visibility = 'public'::charger_visibility)))))
         OR (EXISTS (SELECT 1 FROM public.charging_sessions s
                     WHERE s.charger_id = charger_payment_methods.charger_id AND s.driver_id = auth.uid()))
         OR EXISTS (SELECT 1 FROM public.chargers c
                    WHERE c.id = charger_payment_methods.charger_id AND public.is_admin_for_country(c.country)));

-- 8. After review, assign Chile to the 4Vision operations account (separate step):
-- INSERT INTO public.admin_countries(user_id, country)
--   VALUES ('c9235d73-42d6-43a5-9b7a-47e9496a5e60', 'CL') ON CONFLICT DO NOTHING;
