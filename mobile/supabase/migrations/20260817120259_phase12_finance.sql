-- Phase 12: personal finance, receipts, funding, and shareable reports.

CREATE TABLE public.expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  color text CHECK (color IS NULL OR color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);

CREATE TABLE public.funding_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  source_type text NOT NULL DEFAULT 'personal'
    CHECK (source_type IN ('personal', 'scholarship', 'family', 'loan', 'grant', 'other')),
  amount numeric(14,2) CHECK (amount IS NULL OR amount >= 0),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  funding_source_id uuid REFERENCES public.funding_sources(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  amount numeric(14,2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'NGN' CHECK (char_length(currency) = 3),
  expense_date date NOT NULL,
  notes text CHECK (notes IS NULL OR char_length(notes) <= 4000),
  verification_status text NOT NULL DEFAULT 'self_reported'
    CHECK (verification_status IN ('self_reported', 'receipt_attached', 'verified')),
  verified_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT expenses_verified_check CHECK (
    (verification_status <> 'verified' AND verified_by IS NULL AND verified_at IS NULL)
    OR (verification_status = 'verified' AND verified_by IS NOT NULL AND verified_at IS NOT NULL)
  )
);

CREATE TABLE public.expense_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  media_asset_id uuid REFERENCES public.media_assets(id) ON DELETE SET NULL,
  file_name text,
  mime_type text,
  ocr_extracted jsonb CHECK (ocr_extracted IS NULL OR jsonb_typeof(ocr_extracted) = 'object'),
  ocr_review_status text NOT NULL DEFAULT 'pending'
    CHECK (ocr_review_status IN ('pending', 'accepted', 'rejected', 'skipped')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (expense_id)
);

CREATE TABLE public.finance_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.finance_share_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_id uuid NOT NULL REFERENCES public.finance_reports(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  label text CHECK (label IS NULL OR char_length(label) <= 120),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_share_links_revoked_check CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);

CREATE TABLE public.finance_share_access_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  share_link_id uuid NOT NULL REFERENCES public.finance_share_links(id) ON DELETE CASCADE,
  accessed_at timestamptz NOT NULL DEFAULT now(),
  client_hint text CHECK (client_hint IS NULL OR char_length(client_hint) <= 256)
);

CREATE INDEX expense_categories_user_idx ON public.expense_categories (user_id);
CREATE INDEX funding_sources_user_idx ON public.funding_sources (user_id);
CREATE INDEX expenses_user_date_idx ON public.expenses (user_id, expense_date DESC);
CREATE INDEX expenses_user_category_idx ON public.expenses (user_id, category_id);
CREATE INDEX expense_receipts_expense_idx ON public.expense_receipts (expense_id);
CREATE INDEX finance_reports_user_idx ON public.finance_reports (user_id, created_at DESC);
CREATE INDEX finance_share_links_report_idx ON public.finance_share_links (report_id);
CREATE INDEX finance_share_access_events_link_idx ON public.finance_share_access_events (share_link_id, accessed_at DESC);

CREATE TRIGGER funding_sources_updated_at
BEFORE UPDATE ON public.funding_sources
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER expenses_updated_at
BEFORE UPDATE ON public.expenses
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
