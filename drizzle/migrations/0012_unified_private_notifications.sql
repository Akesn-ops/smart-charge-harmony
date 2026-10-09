CREATE TABLE public.notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, kind text NOT NULL,
 text_key text NOT NULL, parameters jsonb NOT NULL DEFAULT '{}'::jsonb, link text NOT NULL,
 charger_id uuid REFERENCES public.chargers(id) ON DELETE SET NULL,
 reservation_id uuid REFERENCES public.reservations(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz
);
REVOKE ALL ON public.notifications FROM anon,authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Recipients read own notifications" ON public.notifications FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE INDEX notifications_user_created ON public.notifications(user_id,created_at DESC);
CREATE INDEX notifications_unread ON public.notifications(user_id) WHERE read_at IS NULL;
REVOKE ALL ON public.power_notifications FROM anon,authenticated;
GRANT SELECT ON public.power_notifications TO authenticated;
INSERT INTO public.notifications(id,user_id,kind,text_key,parameters,link,charger_id,reservation_id,created_at,read_at)
 SELECT id,user_id,'power','notifications.power','{}'::jsonb,'/app/reservations/'||reservation_id,charger_id,reservation_id,created_at,read_at FROM public.power_notifications WHERE read_at IS NULL;
COMMENT ON TABLE public.power_notifications IS 'DEPRECATED: historical rows preserved unchanged; new alerts and unread legacy copies use notifications.';
ALTER TABLE public.reservations ADD COLUMN cancelled_by uuid;
CREATE FUNCTION public.notification_safe_reason(_text text) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result text := coalesce(_text,''); person record;
BEGIN
 result:=regexp_replace(result,'[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}','[…]','gi');
 result:=regexp_replace(result,'\+?[0-9][0-9 ()-]{5,}[0-9]','[…]','g');
 FOR person IN SELECT full_name FROM public.profiles WHERE length(trim(full_name))>0 LOOP
 result:=replace(result,person.full_name,'[…]');
 IF position(' ' in trim(person.full_name))>0 THEN result:=replace(result,regexp_replace(trim(person.full_name),'^.*\s',''),'[…]'); END IF;
 END LOOP;
 RETURN left(result,160);
END $$;
REVOKE ALL ON FUNCTION public.notification_safe_reason(text) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.notify_app_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
   INSERT INTO public.notifications(user_id,kind,text_key,link,charger_id) SELECT user_id,'charger_pending','notifications.charger_pending','/admin/chargers?notification='||NEW.id,NEW.id FROM public.user_roles WHERE role='admin';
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
  INSERT INTO public.notifications(user_id,kind,text_key,link) SELECT user_id,'support_new','notifications.support_new','/admin/support?notification='||NEW.id FROM public.user_roles WHERE role='admin';
 ELSIF TG_TABLE_NAME='support_replies' THEN
  IF NEW.is_admin AND public.has_role(NEW.author_id,'admin') THEN
   SELECT user_id INTO recipient FROM public.support_requests WHERE id=NEW.request_id;
   IF recipient IS NOT NULL THEN INSERT INTO public.notifications(user_id,kind,text_key,link) VALUES(recipient,'support_reply','notifications.support_reply','/app/support?notification='||NEW.request_id); END IF;
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notify_app_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER notification_reservation AFTER INSERT OR UPDATE OF status ON public.reservations FOR EACH ROW EXECUTE FUNCTION public.notify_app_event();
CREATE TRIGGER notification_charger AFTER INSERT OR UPDATE OF approval_status ON public.chargers FOR EACH ROW EXECUTE FUNCTION public.notify_app_event();
CREATE TRIGGER notification_meter AFTER UPDATE OF status,metered_kwh,final_cost ON public.charging_sessions FOR EACH ROW EXECUTE FUNCTION public.notify_app_event();
CREATE TRIGGER notification_support AFTER INSERT ON public.support_requests FOR EACH ROW EXECUTE FUNCTION public.notify_app_event();
CREATE TRIGGER notification_reply AFTER INSERT ON public.support_replies FOR EACH ROW EXECUTE FUNCTION public.notify_app_event();
CREATE OR REPLACE FUNCTION public.report_charger_power(_charger_id uuid,_host_id uuid,_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.chargers; previous_status text;
BEGIN
 SELECT * INTO c FROM public.chargers WHERE id=_charger_id FOR UPDATE;
 IF NOT FOUND OR c.host_id IS DISTINCT FROM _host_id OR NOT EXISTS(SELECT 1 FROM public.countries WHERE code=c.country AND is_open) THEN RAISE EXCEPTION 'Not authorized'; END IF;
 IF _status NOT IN ('mains','generator','no_power') OR _status IS NULL THEN RAISE EXCEPTION 'Invalid power status'; END IF;
 SELECT status INTO previous_status FROM public.charger_power_status WHERE charger_id=_charger_id;
 INSERT INTO public.charger_power_status(charger_id,status) VALUES(_charger_id,_status) ON CONFLICT(charger_id) DO UPDATE SET status=EXCLUDED.status,changed_at=CASE WHEN charger_power_status.status IS DISTINCT FROM EXCLUDED.status THEN now() ELSE charger_power_status.changed_at END,reported_at=now();
 IF _status='no_power' AND previous_status IS DISTINCT FROM 'no_power' THEN
 INSERT INTO public.notifications(user_id,kind,text_key,link,charger_id,reservation_id) SELECT driver_id,'power','notifications.power','/app/reservations/'||id,_charger_id,id FROM public.reservations WHERE charger_id=_charger_id AND status IN ('pending','confirmed','checked_in','in_progress') AND (end_at>now() OR status IN ('checked_in','in_progress'));
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.report_charger_power(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.report_charger_power(uuid,uuid,text) TO service_role;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;