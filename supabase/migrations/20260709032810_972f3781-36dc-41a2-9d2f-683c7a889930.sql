
-- Lock down SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO service_role;
-- Allow authenticated users to check their own role via RLS-safe SELECT on user_roles instead.
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;

-- Allow demo chargers without a real host
ALTER TABLE public.chargers ALTER COLUMN host_id DROP NOT NULL;
DROP POLICY IF EXISTS "public chargers viewable by all" ON public.chargers;
CREATE POLICY "public chargers viewable by all" ON public.chargers FOR SELECT
  USING (visibility = 'public' OR host_id = auth.uid());

-- ============ DEMO CHARGERS (Santiago + Beirut) ============
INSERT INTO public.chargers (host_id, name, description, address, city, country, latitude, longitude, connector, power_kw, price_per_kwh, currency, visibility, is_available, photo_url, rating, total_sessions) VALUES
(NULL, 'Hub Providencia', 'Estación rápida en pleno Providencia. Acceso 24/7, techado, café al lado.', 'Av. Providencia 1234', 'Santiago', 'CL', -33.4260, -70.6100, 'ccs', 150, 280, 'CLP', 'public', true, NULL, 4.8, 342),
(NULL, 'Las Condes Fast', 'Cargador DC ultra rápido junto a Costanera Center.', 'Av. Kennedy 5601', 'Santiago', 'CL', -33.4172, -70.6068, 'ccs', 350, 320, 'CLP', 'public', true, NULL, 4.9, 210),
(NULL, 'Vitacura Wallbox', 'AC Type 2 en estacionamiento privado residencial.', 'Av. Vitacura 5250', 'Santiago', 'CL', -33.3980, -70.5850, 'type2', 22, 180, 'CLP', 'public', true, NULL, 4.6, 89),
(NULL, 'Ñuñoa Community', 'Cargador compartido por vecinos. Reserva por franja.', 'Av. Irarrázaval 3400', 'Santiago', 'CL', -33.4560, -70.5960, 'type2', 11, 150, 'CLP', 'public', true, NULL, 4.5, 56),
(NULL, 'Maipú Mall', 'Cargador rápido en Mall Plaza Oeste.', 'Américo Vespucio 399', 'Santiago', 'CL', -33.5100, -70.7580, 'chademo', 50, 240, 'CLP', 'public', false, NULL, 4.3, 178),
(NULL, 'Valparaíso Puerto', 'Vista al mar mientras cargas.', 'Av. Errázuriz 1500', 'Valparaíso', 'CL', -33.0472, -71.6127, 'ccs', 120, 300, 'CLP', 'public', true, NULL, 4.7, 92),
(NULL, 'Hamra Central', 'Charger DC rápido en el corazón de Hamra.', 'Rue Hamra', 'Beirut', 'LB', 33.8969, 35.4780, 'ccs', 150, 45, 'USD', 'public', true, NULL, 4.7, 145),
(NULL, 'Achrafieh Wallbox', 'AC en zona residencial premium.', 'Sassine Square', 'Beirut', 'LB', 33.8890, 35.5170, 'type2', 22, 12, 'USD', 'public', true, NULL, 4.4, 63),
(NULL, 'Downtown Beirut', 'Ultra rápido junto a Martyrs Square.', 'Martyrs Square', 'Beirut', 'LB', 33.8975, 35.5060, 'ccs', 350, 55, 'USD', 'public', true, NULL, 4.9, 201),
(NULL, 'Jounieh Coast', 'Costero, ideal para viajeros hacia el norte.', 'Jounieh Bay', 'Jounieh', 'LB', 33.9808, 35.6178, 'chademo', 50, 35, 'USD', 'public', true, NULL, 4.5, 78);
