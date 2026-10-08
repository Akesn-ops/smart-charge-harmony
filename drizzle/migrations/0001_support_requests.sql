CREATE TABLE public.support_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  contact_email text,
  category text NOT NULL CHECK (category IN ('charging','payment','host','account','other')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 5 AND 4000),
  session_id uuid REFERENCES public.charging_sessions(id) ON DELETE SET NULL,
  charger_id uuid REFERENCES public.chargers(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR contact_email IS NOT NULL)
);
CREATE INDEX support_requests_user_idx ON public.support_requests(user_id, created_at DESC);
CREATE INDEX support_requests_email_idx ON public.support_requests(lower(contact_email), created_at DESC);
CREATE INDEX support_requests_status_idx ON public.support_requests(status, created_at DESC);

CREATE TABLE public.support_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.support_requests(id) ON DELETE CASCADE,
  author_id uuid NOT NULL,
  is_admin boolean NOT NULL DEFAULT false,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_replies_request_idx ON public.support_replies(request_id, created_at);

GRANT SELECT ON public.support_requests TO authenticated;
GRANT SELECT ON public.support_replies TO authenticated;
GRANT ALL ON public.support_requests TO service_role;
GRANT ALL ON public.support_replies TO service_role;

ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_replies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own or admin read requests" ON public.support_requests FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "own or admin read replies" ON public.support_replies FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.support_requests r WHERE r.id = request_id AND (r.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))));