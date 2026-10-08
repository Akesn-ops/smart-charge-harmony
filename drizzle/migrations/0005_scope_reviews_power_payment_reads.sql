DROP POLICY IF EXISTS "reviews viewable by authenticated" ON public.reviews;
CREATE POLICY "reviews visible with charger" ON public.reviews FOR SELECT TO authenticated
USING (author_id = auth.uid() OR target_user_id = auth.uid() OR EXISTS (
  SELECT 1 FROM public.chargers c WHERE c.id = reviews.charger_id AND (
    (c.visibility = 'public'::charger_visibility AND c.approval_status = 'approved')
    OR c.host_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))));

DROP POLICY IF EXISTS "signed in read power" ON public.charger_power_status;
CREATE POLICY "power visible with charger" ON public.charger_power_status FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.chargers c WHERE c.id = charger_power_status.charger_id AND (
    (c.visibility = 'public'::charger_visibility AND c.approval_status = 'approved')
    OR c.host_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))));

DROP POLICY IF EXISTS "signed-in users read accepted methods" ON public.host_payment_methods;
CREATE POLICY "methods visible for listed hosts" ON public.host_payment_methods FOR SELECT TO authenticated
USING (host_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role) OR EXISTS (
  SELECT 1 FROM public.chargers c WHERE c.host_id = host_payment_methods.host_id
    AND c.visibility = 'public'::charger_visibility AND c.approval_status = 'approved'));