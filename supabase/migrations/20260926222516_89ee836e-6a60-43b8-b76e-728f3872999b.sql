REVOKE SELECT ON public.chargers FROM anon, authenticated;
GRANT SELECT (id, host_id, name, description, address, city, country, latitude, longitude, connector, power_kw, price_per_kwh, currency, visibility, is_available, photo_url, rating, total_sessions, created_at, updated_at) ON public.chargers TO anon, authenticated;
GRANT ALL ON public.chargers TO service_role;