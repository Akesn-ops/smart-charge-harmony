CREATE TABLE public.charger_details (
 charger_id uuid PRIMARY KEY REFERENCES public.chargers(id) ON DELETE CASCADE,
 photo_paths text[] NOT NULL,
 access_note text NOT NULL DEFAULT '',
 updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT charger_details_photo_count CHECK (cardinality(photo_paths) BETWEEN 1 AND 4),
 CONSTRAINT charger_details_note_length CHECK (char_length(access_note) <= 500)
);
REVOKE ALL ON public.charger_details FROM anon, authenticated;
GRANT SELECT ON public.charger_details TO authenticated;
GRANT ALL ON public.charger_details TO service_role;
ALTER TABLE public.charger_details ENABLE ROW LEVEL SECURITY;
CREATE POLICY "visible charger details" ON public.charger_details FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.chargers c WHERE c.id = charger_id AND ((c.visibility = 'public' AND c.approval_status = 'approved') OR c.host_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))));
COMMENT ON TABLE public.charger_details IS 'Ordered private bucket paths and optional access note; all writes through ownership-checked server functions. chargers.photo_url remains the required first photo.';