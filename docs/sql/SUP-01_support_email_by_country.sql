-- SUP-01 Support email per country. Apply BEFORE merging the SUP-01 pull request.
-- Must run as one transaction: country_catalog() returns SETOF countries, so the
-- new column and the redefined function have to change together.
BEGIN;

ALTER TABLE public.countries ADD COLUMN IF NOT EXISTS support_email text NOT NULL DEFAULT ''
  CHECK (support_email = '' OR support_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

-- Today's address everywhere, 4Vision's for Chile.
UPDATE public.countries SET support_email = 'ahmad.homaidan@akesn.com' WHERE support_email = '';
UPDATE public.countries SET support_email = 'wasla@4vision.cl' WHERE code = 'CL';

-- Same as today plus support_email at the end (signed-in users only, like WhatsApp).
CREATE OR REPLACE FUNCTION public.country_catalog()
 RETURNS SETOF countries
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT code,names,is_open,languages,default_language,
 CASE WHEN auth.uid() IS NOT NULL THEN currency ELSE 'USD' END,
 CASE WHEN auth.uid() IS NOT NULL THEN payment_methods ELSE ARRAY[]::text[] END,
 CASE WHEN auth.uid() IS NOT NULL THEN map_center ELSE '[0,0]'::jsonb END,
 CASE WHEN auth.uid() IS NOT NULL THEN map_zoom ELSE 1 END,
 CASE WHEN auth.uid() IS NOT NULL THEN search_bbox ELSE '[-180,-90,180,90]'::jsonb END,
 mapbox_country_filter,CASE WHEN auth.uid() IS NOT NULL THEN support_whatsapp ELSE '' END,
 CASE WHEN auth.uid() IS NOT NULL THEN secondary_currency ELSE NULL END,
 CASE WHEN auth.uid() IS NOT NULL THEN cities ELSE '[]'::jsonb END,
 CASE WHEN auth.uid() IS NOT NULL THEN platform_fee_rate ELSE 0 END,
 CASE WHEN auth.uid() IS NOT NULL THEN avg_price_per_kwh ELSE 0 END,
 CASE WHEN auth.uid() IS NOT NULL THEN wallet_enabled ELSE false END,
 demo_hide_threshold,
 demo_hidden,
 CASE WHEN auth.uid() IS NOT NULL THEN secondary_rate_updated_at ELSE NULL END,
 NULL::uuid,
 time_zone,
 CASE WHEN auth.uid() IS NOT NULL THEN support_email ELSE '' END
 FROM public.countries ORDER BY code
$function$;

COMMIT;
