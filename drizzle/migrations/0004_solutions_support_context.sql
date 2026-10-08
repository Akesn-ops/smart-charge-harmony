ALTER TABLE public.support_requests ADD COLUMN solution_line text;
ALTER TABLE public.support_requests ADD CONSTRAINT support_requests_solution_line_check CHECK (solution_line IS NULL OR (category = 'solutions' AND solution_line IN ('generator','backup','ev')));
ALTER TABLE public.support_requests DROP CONSTRAINT support_requests_category_check;
ALTER TABLE public.support_requests ADD CONSTRAINT support_requests_category_check CHECK (category IN ('charging','payment','host','account','other','solutions'));
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.support_requests FROM anon, authenticated;
REVOKE ALL (solution_line) ON public.support_requests FROM anon, authenticated;
GRANT SELECT (solution_line) ON public.support_requests TO authenticated;
COMMENT ON COLUMN public.support_requests.solution_line IS 'Optional AKESN proposal line, written only by validated support server functions.';