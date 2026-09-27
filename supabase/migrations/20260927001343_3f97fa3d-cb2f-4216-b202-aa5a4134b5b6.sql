-- 2. Realtime
ALTER TABLE public.reservations REPLICA IDENTITY FULL;
ALTER TABLE public.chargers REPLICA IDENTITY FULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
END $$;
ALTER PUBLICATION supabase_realtime ADD TABLE public.reservations, public.payments, public.wallet_transactions, public.chargers;

-- 3. Reviews: one per author per session
ALTER TABLE public.reviews DROP CONSTRAINT IF EXISTS reviews_charger_id_driver_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS reviews_one_per_author_session ON public.reviews (session_id, author_id);

-- 4. Lebanese defaults
UPDATE public.profiles SET preferred_language='ar' WHERE preferred_language='es' OR preferred_language IS NULL;
UPDATE public.profiles SET country='LB' WHERE country='CL' OR country IS NULL;
UPDATE public.chargers SET country='LB' WHERE country='CL';
UPDATE public.chargers SET currency='USD' WHERE currency='CLP';
UPDATE public.charging_sessions SET currency='USD' WHERE currency='CLP';
UPDATE public.payments SET currency='USD' WHERE currency='CLP';
UPDATE public.wallet_transactions SET currency='USD' WHERE currency='CLP';
UPDATE public.top_up_requests SET currency='USD' WHERE currency='CLP';
UPDATE public.wallets SET currency='USD' WHERE currency='CLP';
ALTER TABLE public.chargers ALTER COLUMN currency SET DEFAULT 'USD', ALTER COLUMN country SET DEFAULT 'LB';
ALTER TABLE public.charging_sessions ALTER COLUMN currency SET DEFAULT 'USD';
ALTER TABLE public.payments ALTER COLUMN currency SET DEFAULT 'USD';
ALTER TABLE public.wallet_transactions ALTER COLUMN currency SET DEFAULT 'USD';
ALTER TABLE public.top_up_requests ALTER COLUMN currency SET DEFAULT 'USD';
ALTER TABLE public.wallets ALTER COLUMN currency SET DEFAULT 'USD';
ALTER TABLE public.profiles ALTER COLUMN country SET DEFAULT 'LB', ALTER COLUMN preferred_language SET DEFAULT 'ar';
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_preferred_language_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_preferred_language_check CHECK (preferred_language IN ('ar','en'));