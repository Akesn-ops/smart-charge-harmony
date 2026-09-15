CREATE OR REPLACE FUNCTION public.can_review_session(_session_id uuid, _author_id uuid, _author_role text, _target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.charging_sessions s
    JOIN public.chargers c ON c.id = s.charger_id
    WHERE s.id = _session_id
      AND (
        (_author_role = 'driver' AND _author_id = s.driver_id AND _target_user_id IS NOT DISTINCT FROM c.host_id)
        OR
        (_author_role = 'host' AND _author_id = c.host_id AND _target_user_id IS NOT DISTINCT FROM s.driver_id)
      )
  )
$$;

REVOKE ALL ON FUNCTION public.can_review_session(uuid, uuid, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_review_session(uuid, uuid, text, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "authors create own reviews" ON public.reviews;

CREATE POLICY "authors create verified reviews"
ON public.reviews
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = author_id
  AND author_role IN ('driver','host')
  AND session_id IS NOT NULL
  AND public.can_review_session(session_id, auth.uid(), author_role, target_user_id)
);

CREATE POLICY "authors delete own reviews"
ON public.reviews
FOR DELETE
TO authenticated
USING (auth.uid() = author_id);
