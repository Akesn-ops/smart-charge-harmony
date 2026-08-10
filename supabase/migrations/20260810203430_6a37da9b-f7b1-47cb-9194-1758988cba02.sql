CREATE TABLE public.top_up_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'CLP',
  status text NOT NULL DEFAULT 'pending',
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.top_up_requests TO authenticated;
GRANT ALL ON public.top_up_requests TO service_role;

ALTER TABLE public.top_up_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own top-up requests" ON public.top_up_requests
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Users can create own top-up requests" ON public.top_up_requests
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

GRANT ALL ON public.favorites TO authenticated;
GRANT ALL ON public.favorites TO service_role;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_top_up_requests_updated
  BEFORE UPDATE ON public.top_up_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();