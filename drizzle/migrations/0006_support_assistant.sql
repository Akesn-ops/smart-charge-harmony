ALTER TABLE public.support_requests ADD COLUMN IF NOT EXISTS via_assistant boolean NOT NULL DEFAULT false;
CREATE TABLE public.assistant_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assistant_usage_user_time ON public.assistant_usage (user_id, created_at DESC);
REVOKE ALL ON public.assistant_usage FROM anon, authenticated;
GRANT SELECT ON public.assistant_usage TO authenticated;
GRANT ALL ON public.assistant_usage TO service_role;
ALTER TABLE public.assistant_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own assistant usage" ON public.assistant_usage FOR SELECT TO authenticated USING (auth.uid() = user_id);