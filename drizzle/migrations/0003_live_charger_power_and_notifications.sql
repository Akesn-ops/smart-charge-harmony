CREATE TABLE public.charger_power_status (
 charger_id uuid PRIMARY KEY REFERENCES public.chargers(id) ON DELETE CASCADE,
 status text NOT NULL CHECK (status IN ('mains','generator','no_power')),
 changed_at timestamptz NOT NULL DEFAULT now(),
 reported_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.charger_power_status FROM anon, authenticated;
GRANT SELECT ON public.charger_power_status TO authenticated;
GRANT ALL ON public.charger_power_status TO service_role;
ALTER TABLE public.charger_power_status ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed in read power" ON public.charger_power_status FOR SELECT TO authenticated USING (true);
CREATE TABLE public.power_notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 charger_id uuid NOT NULL REFERENCES public.chargers(id) ON DELETE CASCADE,
 reservation_id uuid NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
 charger_name text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 read_at timestamptz
);
REVOKE ALL ON public.power_notifications FROM anon, authenticated;
GRANT SELECT ON public.power_notifications TO authenticated;
GRANT ALL ON public.power_notifications TO service_role;
ALTER TABLE public.power_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own power notifications" ON public.power_notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX power_notifications_user_created ON public.power_notifications(user_id, created_at DESC);
CREATE OR REPLACE FUNCTION public.report_charger_power(_charger_id uuid, _host_id uuid, _status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.chargers; previous_status text;
BEGIN
 SELECT * INTO c FROM public.chargers WHERE id = _charger_id FOR UPDATE;
 IF NOT FOUND OR c.host_id IS DISTINCT FROM _host_id OR c.country <> 'LB' THEN RAISE EXCEPTION 'Not authorized'; END IF;
 IF _status NOT IN ('mains','generator','no_power') OR _status IS NULL THEN RAISE EXCEPTION 'Invalid power status'; END IF;
 SELECT status INTO previous_status FROM public.charger_power_status WHERE charger_id = _charger_id;
 INSERT INTO public.charger_power_status(charger_id,status) VALUES (_charger_id,_status)
 ON CONFLICT(charger_id) DO UPDATE SET status = EXCLUDED.status,
 changed_at = CASE WHEN charger_power_status.status IS DISTINCT FROM EXCLUDED.status THEN now() ELSE charger_power_status.changed_at END,
 reported_at = now();
 IF _status = 'no_power' AND previous_status IS DISTINCT FROM 'no_power' THEN
 INSERT INTO public.power_notifications(user_id,charger_id,reservation_id,charger_name)
 SELECT driver_id,_charger_id,id,c.name FROM public.reservations
 WHERE charger_id = _charger_id AND status IN ('pending','confirmed','checked_in','in_progress')
 AND (end_at > now() OR status IN ('checked_in','in_progress'));
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.report_charger_power(uuid,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.report_charger_power(uuid,uuid,text) TO service_role;
CREATE OR REPLACE FUNCTION public.guard_reservation_power() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.chargers;
BEGIN
 SELECT * INTO c FROM public.chargers WHERE id = NEW.charger_id FOR UPDATE;
 IF NOT FOUND OR c.country <> 'LB' OR c.approval_status <> 'approved' OR NOT c.is_available THEN RAISE EXCEPTION 'Charger is not available for new reservations'; END IF;
 IF EXISTS(SELECT 1 FROM public.charger_power_status WHERE charger_id=NEW.charger_id AND status='no_power') THEN RAISE EXCEPTION 'charger_no_power'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_reservation_power() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER reservation_power_guard BEFORE INSERT ON public.reservations FOR EACH ROW EXECUTE FUNCTION public.guard_reservation_power();
ALTER PUBLICATION supabase_realtime ADD TABLE public.charger_power_status, public.power_notifications;