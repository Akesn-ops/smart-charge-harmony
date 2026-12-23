-- PAY-01 Mercado Pago marketplace (Split de Pagos 1:1), test mode first.
-- Apply BEFORE merging the PAY-01 pull request. Safe to run twice. Additive only: no existing table changes.
-- All three tables are server-only: RLS on, no policies, no client grants. Hosts' tokens are stored
-- encrypted by the server (AES-GCM, key in the MP_TOKEN_KEY secret), never in plain text.

-- 1. Each host's connected Mercado Pago account, per country.
CREATE TABLE IF NOT EXISTS public.mp_seller_accounts (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  country text NOT NULL REFERENCES public.countries(code),
  mp_user_id bigint NOT NULL,
  access_token text NOT NULL,            -- encrypted
  refresh_token text,                    -- encrypted
  public_key text,
  live_mode boolean NOT NULL DEFAULT false,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, country)
);
CREATE INDEX IF NOT EXISTS mp_seller_accounts_mp_user_idx ON public.mp_seller_accounts(country, mp_user_id);
ALTER TABLE public.mp_seller_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mp_seller_accounts FROM anon, authenticated;

-- 2. One-time OAuth states (protect the connection against forged callbacks; used within 15 minutes).
CREATE TABLE IF NOT EXISTS public.mp_oauth_states (
  state text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  country text NOT NULL REFERENCES public.countries(code),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.mp_oauth_states ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mp_oauth_states FROM anon, authenticated;

-- 3. Charges created through Mercado Pago and their latest state (from signed notifications).
CREATE TABLE IF NOT EXISTS public.mp_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country text NOT NULL REFERENCES public.countries(code),
  charger_id uuid REFERENCES public.chargers(id) ON DELETE SET NULL,
  seller_id uuid NOT NULL REFERENCES auth.users(id),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  amount numeric NOT NULL CHECK (amount > 0),
  marketplace_fee numeric NOT NULL DEFAULT 0 CHECK (marketplace_fee >= 0 AND marketplace_fee < amount),
  currency text NOT NULL,
  preference_id text,
  payment_id text,
  status text NOT NULL DEFAULT 'created'
    CHECK (status IN ('created','pending','approved','rejected','refunded','cancelled')),
  status_detail text,
  live_mode boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mp_payments_country_created_idx ON public.mp_payments(country, created_at DESC);
ALTER TABLE public.mp_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mp_payments FROM anon, authenticated;

-- Secrets to add in Lovable Cloud (never in the repository, chat or email), for test mode in Chile:
--   MP_TOKEN_KEY            base64 of 32 random bytes (e.g. `openssl rand -base64 32`)
--   MP_CL_CLIENT_ID         from the Mercado Pago app "Wasla Chile (pruebas)"
--   MP_CL_CLIENT_SECRET     from the same app
--   MP_CL_WEBHOOK_SECRET    from the app's Webhooks settings
--   (MP_CL_MODE stays unset = test mode; "live" only after the 4Vision company account exists and is approved)
