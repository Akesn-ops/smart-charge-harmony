-- TEMPORARY (pilot): accepted payment methods per host. Remove when the in-app wallet ships.
CREATE TABLE public.host_payment_methods (
  host_id uuid PRIMARY KEY,
  methods text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.host_payment_methods IS 'TEMPORARY pilot feature: which payment methods a host accepts. Method codes only, never account details.';
GRANT SELECT ON public.host_payment_methods TO authenticated;
GRANT ALL ON public.host_payment_methods TO service_role;
ALTER TABLE public.host_payment_methods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "signed-in users read accepted methods" ON public.host_payment_methods FOR SELECT TO authenticated USING (true);