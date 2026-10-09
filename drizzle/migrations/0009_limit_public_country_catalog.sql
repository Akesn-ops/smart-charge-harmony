CREATE OR REPLACE FUNCTION public.country_catalog() RETURNS SETOF public.countries LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT code, names, is_open, languages, default_language,
 CASE WHEN auth.uid() IS NOT NULL THEN currency ELSE 'USD' END,
 CASE WHEN auth.uid() IS NOT NULL THEN payment_methods ELSE ARRAY[]::text[] END,
 CASE WHEN auth.uid() IS NOT NULL THEN map_center ELSE '[0,0]'::jsonb END,
 CASE WHEN auth.uid() IS NOT NULL THEN map_zoom ELSE 1 END,
 CASE WHEN auth.uid() IS NOT NULL THEN search_bbox ELSE '[-180,-90,180,90]'::jsonb END,
 mapbox_country_filter,
 CASE WHEN auth.uid() IS NOT NULL THEN support_whatsapp ELSE '' END,
 CASE WHEN auth.uid() IS NOT NULL THEN secondary_currency ELSE NULL END,
 CASE WHEN auth.uid() IS NOT NULL THEN cities ELSE '[]'::jsonb END,
 CASE WHEN auth.uid() IS NOT NULL THEN platform_fee_rate ELSE 0 END,
 CASE WHEN auth.uid() IS NOT NULL THEN avg_price_per_kwh ELSE 0 END
FROM public.countries ORDER BY code
$$;
COMMENT ON FUNCTION public.country_catalog() IS 'Public signup catalog contains country choices and availability; operational country settings require authenticated reads.';