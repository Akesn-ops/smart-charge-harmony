-- Spanish is offered in Chile and Morocco, but profiles only accepted ar/en/fr,
-- so handle_new_user silently skipped the profile row for Spanish sign-ups.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_preferred_language_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_preferred_language_check CHECK (preferred_language IN ('ar','en','fr','es'));
