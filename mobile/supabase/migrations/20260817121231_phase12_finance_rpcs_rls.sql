-- Phase 12: owner-private finance RPCs, report sharing, and read-only RLS.

-- ─── Private owner-authorized write helpers ─────────────────────────────────

CREATE OR REPLACE FUNCTION private.create_expense_category(
  p_name text,
  p_color text DEFAULT NULL
)
RETURNS public.expense_categories
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_result public.expense_categories;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  INSERT INTO public.expense_categories (user_id, name, color)
  VALUES (
    v_caller,
    trim(p_name),
    CASE WHEN p_color IS NULL THEN NULL ELSE NULLIF(trim(p_color), '') END
  )
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.update_expense_category(
  p_expense_category_id uuid,
  p_name text,
  p_color text DEFAULT NULL
)
RETURNS public.expense_categories
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_result public.expense_categories;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  UPDATE public.expense_categories
  SET
    name = trim(p_name),
    color = CASE WHEN p_color IS NULL THEN NULL ELSE NULLIF(trim(p_color), '') END
  WHERE id = p_expense_category_id
    AND user_id = auth.uid()
  RETURNING * INTO v_result;

  IF v_result.id IS NULL THEN
    RAISE EXCEPTION 'Expense category not found';
  END IF;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.delete_expense_category(
  p_expense_category_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  DELETE FROM public.expense_categories
  WHERE id = p_expense_category_id
    AND user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Expense category not found';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.create_funding_source(
  p_name text,
  p_source_type text DEFAULT 'personal',
  p_amount numeric DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS public.funding_sources
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_result public.funding_sources;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  INSERT INTO public.funding_sources (
    user_id,
    name,
    source_type,
    amount,
    notes
  )
  VALUES (
    v_caller,
    trim(p_name),
    p_source_type,
    p_amount,
    CASE WHEN p_notes IS NULL THEN NULL ELSE NULLIF(trim(p_notes), '') END
  )
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.update_funding_source(
  p_funding_source_id uuid,
  p_name text,
  p_source_type text DEFAULT 'personal',
  p_amount numeric DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS public.funding_sources
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_result public.funding_sources;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  UPDATE public.funding_sources
  SET
    name = trim(p_name),
    source_type = p_source_type,
    amount = p_amount,
    notes = CASE WHEN p_notes IS NULL THEN NULL ELSE NULLIF(trim(p_notes), '') END
  WHERE id = p_funding_source_id
    AND user_id = auth.uid()
  RETURNING * INTO v_result;

  IF v_result.id IS NULL THEN
    RAISE EXCEPTION 'Funding source not found';
  END IF;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.delete_funding_source(
  p_funding_source_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  DELETE FROM public.funding_sources
  WHERE id = p_funding_source_id
    AND user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Funding source not found';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.assert_finance_references_owned(
  p_category_id uuid,
  p_funding_source_id uuid
)
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_category_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM public.expense_categories
      WHERE id = p_category_id
        AND user_id = auth.uid()
    )
  THEN
    RAISE EXCEPTION 'Expense category is unavailable';
  END IF;

  IF p_funding_source_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM public.funding_sources
      WHERE id = p_funding_source_id
        AND user_id = auth.uid()
    )
  THEN
    RAISE EXCEPTION 'Funding source is unavailable';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.create_expense(
  p_category_id uuid,
  p_funding_source_id uuid,
  p_title text,
  p_amount numeric,
  p_currency text,
  p_expense_date date,
  p_notes text DEFAULT NULL
)
RETURNS public.expenses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_result public.expenses;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  PERFORM private.assert_finance_references_owned(
    p_category_id,
    p_funding_source_id
  );

  INSERT INTO public.expenses (
    user_id,
    category_id,
    funding_source_id,
    title,
    amount,
    currency,
    expense_date,
    notes,
    verification_status,
    verified_by,
    verified_at
  )
  VALUES (
    v_caller,
    p_category_id,
    p_funding_source_id,
    trim(p_title),
    p_amount,
    upper(trim(p_currency)),
    p_expense_date,
    CASE WHEN p_notes IS NULL THEN NULL ELSE NULLIF(trim(p_notes), '') END,
    'self_reported',
    NULL,
    NULL
  )
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.update_expense(
  p_expense_id uuid,
  p_category_id uuid,
  p_funding_source_id uuid,
  p_title text,
  p_amount numeric,
  p_currency text,
  p_expense_date date,
  p_notes text DEFAULT NULL
)
RETURNS public.expenses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_result public.expenses;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  PERFORM private.assert_finance_references_owned(
    p_category_id,
    p_funding_source_id
  );

  UPDATE public.expenses
  SET
    category_id = p_category_id,
    funding_source_id = p_funding_source_id,
    title = trim(p_title),
    amount = p_amount,
    currency = upper(trim(p_currency)),
    expense_date = p_expense_date,
    notes = CASE WHEN p_notes IS NULL THEN NULL ELSE NULLIF(trim(p_notes), '') END
  WHERE id = p_expense_id
    AND user_id = auth.uid()
    AND verification_status <> 'verified'
  RETURNING * INTO v_result;

  IF v_result.id IS NULL THEN
    RAISE EXCEPTION 'Editable expense not found';
  END IF;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.delete_expense(p_expense_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  DELETE FROM public.expenses
  WHERE id = p_expense_id
    AND user_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Expense not found';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.attach_receipt_to_expense(
  p_expense_id uuid,
  p_media_asset_id uuid,
  p_file_name text,
  p_mime_type text,
  p_ocr_extracted jsonb DEFAULT NULL
)
RETURNS public.expense_receipts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_result public.expense_receipts;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.expenses
    WHERE id = p_expense_id
      AND user_id = v_caller
      AND verification_status <> 'verified'
  ) THEN
    RAISE EXCEPTION 'Editable expense not found';
  END IF;

  IF p_media_asset_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM public.media_assets
      WHERE id = p_media_asset_id
        AND user_id = v_caller
    )
  THEN
    RAISE EXCEPTION 'Media asset is unavailable';
  END IF;

  INSERT INTO public.expense_receipts (
    expense_id,
    user_id,
    media_asset_id,
    file_name,
    mime_type,
    ocr_extracted
  )
  VALUES (
    p_expense_id,
    v_caller,
    p_media_asset_id,
    CASE WHEN p_file_name IS NULL THEN NULL ELSE NULLIF(trim(p_file_name), '') END,
    CASE WHEN p_mime_type IS NULL THEN NULL ELSE NULLIF(trim(p_mime_type), '') END,
    p_ocr_extracted
  )
  ON CONFLICT (expense_id) DO UPDATE
  SET
    media_asset_id = EXCLUDED.media_asset_id,
    file_name = EXCLUDED.file_name,
    mime_type = EXCLUDED.mime_type,
    ocr_extracted = EXCLUDED.ocr_extracted,
    ocr_review_status = 'pending'
  WHERE public.expense_receipts.user_id = v_caller
  RETURNING * INTO v_result;

  IF v_result.id IS NULL THEN
    RAISE EXCEPTION 'Receipt is unavailable';
  END IF;

  UPDATE public.expenses
  SET
    verification_status = 'receipt_attached',
    verified_by = NULL,
    verified_at = NULL
  WHERE id = p_expense_id
    AND user_id = v_caller;

  RETURN v_result;
END;
$$;

-- ─── Private summaries, reports, and share links ────────────────────────────

CREATE OR REPLACE FUNCTION private.get_finance_summary()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  WITH owned_expenses AS (
    SELECT
      e.id,
      e.category_id,
      e.funding_source_id,
      e.amount,
      e.currency,
      e.expense_date
    FROM public.expenses e
    WHERE e.user_id = auth.uid()
  ),
  totals_by_currency AS (
    SELECT
      currency,
      count(*) AS expense_count,
      sum(amount) AS total_amount
    FROM owned_expenses
    GROUP BY currency
  ),
  totals_by_category AS (
    SELECT
      e.category_id,
      coalesce(c.name, 'Uncategorized') AS category_name,
      e.currency,
      count(*) AS expense_count,
      sum(e.amount) AS total_amount
    FROM owned_expenses e
    LEFT JOIN public.expense_categories c
      ON c.id = e.category_id
     AND c.user_id = auth.uid()
    GROUP BY e.category_id, c.name, e.currency
  ),
  totals_by_funding AS (
    SELECT
      e.funding_source_id,
      coalesce(f.name, 'Unassigned') AS funding_source_name,
      e.currency,
      count(*) AS expense_count,
      sum(e.amount) AS total_amount
    FROM owned_expenses e
    LEFT JOIN public.funding_sources f
      ON f.id = e.funding_source_id
     AND f.user_id = auth.uid()
    GROUP BY e.funding_source_id, f.name, e.currency
  )
  SELECT jsonb_build_object(
    'user_id', auth.uid(),
    'expense_count', (SELECT count(*) FROM owned_expenses),
    'date_range', jsonb_build_object(
      'start_date', (SELECT min(expense_date) FROM owned_expenses),
      'end_date', (SELECT max(expense_date) FROM owned_expenses)
    ),
    'totals_by_currency', coalesce(
      (
        SELECT jsonb_agg(to_jsonb(t) ORDER BY t.currency)
        FROM totals_by_currency t
      ),
      '[]'::jsonb
    ),
    'totals_by_category', coalesce(
      (
        SELECT jsonb_agg(
          to_jsonb(c)
          ORDER BY c.category_name, c.currency, c.category_id
        )
        FROM totals_by_category c
      ),
      '[]'::jsonb
    ),
    'totals_by_funding', coalesce(
      (
        SELECT jsonb_agg(
          to_jsonb(f)
          ORDER BY f.funding_source_name, f.currency, f.funding_source_id
        )
        FROM totals_by_funding f
      ),
      '[]'::jsonb
    )
  );
$$;

CREATE OR REPLACE FUNCTION private.create_finance_report(p_title text)
RETURNS public.finance_reports
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_snapshot jsonb;
  v_result public.finance_reports;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT jsonb_build_object(
    'generated_at', now(),
    'summary', private.get_finance_summary(),
    'expenses', coalesce(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', e.id,
            'title', e.title,
            'amount', e.amount,
            'currency', e.currency,
            'expense_date', e.expense_date,
            'notes', e.notes,
            'verification_status', e.verification_status,
            'category', CASE
              WHEN c.id IS NULL THEN NULL
              ELSE jsonb_build_object(
                'id', c.id,
                'name', c.name,
                'color', c.color
              )
            END,
            'funding_source', CASE
              WHEN f.id IS NULL THEN NULL
              ELSE jsonb_build_object(
                'id', f.id,
                'name', f.name,
                'source_type', f.source_type
              )
            END,
            'receipt_attached', (r.id IS NOT NULL)
          )
          ORDER BY e.expense_date DESC, e.created_at DESC, e.id
        )
        FROM public.expenses e
        LEFT JOIN public.expense_categories c
          ON c.id = e.category_id
         AND c.user_id = v_caller
        LEFT JOIN public.funding_sources f
          ON f.id = e.funding_source_id
         AND f.user_id = v_caller
        LEFT JOIN public.expense_receipts r
          ON r.expense_id = e.id
         AND r.user_id = v_caller
        WHERE e.user_id = v_caller
      ),
      '[]'::jsonb
    )
  )
  INTO v_snapshot;

  INSERT INTO public.finance_reports (user_id, title, snapshot)
  VALUES (v_caller, trim(p_title), v_snapshot)
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.create_finance_share_link(
  p_report_id uuid,
  p_label text,
  p_expires_at timestamptz
)
RETURNS TABLE (
  share_link_id uuid,
  token text,
  expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, extensions
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_token text;
  v_link public.finance_share_links;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_expires_at IS NULL OR p_expires_at <= now() THEN
    RAISE EXCEPTION 'Share link expiry must be in the future';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.finance_reports
    WHERE id = p_report_id
      AND user_id = v_caller
  ) THEN
    RAISE EXCEPTION 'Finance report not found';
  END IF;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  INSERT INTO public.finance_share_links (
    user_id,
    report_id,
    token_hash,
    label,
    expires_at
  )
  VALUES (
    v_caller,
    p_report_id,
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    CASE WHEN p_label IS NULL THEN NULL ELSE NULLIF(trim(p_label), '') END,
    p_expires_at
  )
  RETURNING * INTO v_link;

  RETURN QUERY
  SELECT v_link.id, v_token, v_link.expires_at;
END;
$$;

CREATE OR REPLACE FUNCTION private.revoke_finance_share_link(
  p_share_link_id uuid
)
RETURNS public.finance_share_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_result public.finance_share_links;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  UPDATE public.finance_share_links
  SET revoked_at = coalesce(revoked_at, now())
  WHERE id = p_share_link_id
    AND user_id = auth.uid()
  RETURNING * INTO v_result;

  IF v_result.id IS NULL THEN
    RAISE EXCEPTION 'Finance share link not found';
  END IF;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION private.access_finance_share(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, extensions
AS $$
DECLARE
  v_link public.finance_share_links;
  v_report public.finance_reports;
  v_client_hint text;
BEGIN
  IF p_token IS NULL OR char_length(trim(p_token)) <> 64 THEN
    RAISE EXCEPTION 'Finance share link is invalid or expired';
  END IF;

  SELECT *
  INTO v_link
  FROM public.finance_share_links
  WHERE token_hash = encode(
      extensions.digest(trim(p_token), 'sha256'),
      'hex'
    )
    AND revoked_at IS NULL
    AND expires_at > now();

  IF v_link.id IS NULL THEN
    RAISE EXCEPTION 'Finance share link is invalid or expired';
  END IF;

  SELECT *
  INTO v_report
  FROM public.finance_reports
  WHERE id = v_link.report_id
    AND user_id = v_link.user_id;

  IF v_report.id IS NULL THEN
    RAISE EXCEPTION 'Finance share link is invalid or expired';
  END IF;

  BEGIN
    v_client_hint := left(
      current_setting('request.headers', true)::jsonb ->> 'user-agent',
      256
    );
  EXCEPTION
    WHEN others THEN
      v_client_hint := NULL;
  END;

  INSERT INTO public.finance_share_access_events (
    share_link_id,
    client_hint
  )
  VALUES (v_link.id, v_client_hint);

  RETURN jsonb_build_object(
    'report_id', v_report.id,
    'title', v_report.title,
    'created_at', v_report.created_at,
    'share_label', v_link.label,
    'share_expires_at', v_link.expires_at,
    'snapshot', v_report.snapshot
  );
END;
$$;

-- ─── Public RPC surface ─────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.create_expense_category(
  p_name text,
  p_color text DEFAULT NULL
)
RETURNS public.expense_categories
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.create_expense_category(p_name, p_color);
$$;

CREATE OR REPLACE FUNCTION public.update_expense_category(
  p_expense_category_id uuid,
  p_name text,
  p_color text DEFAULT NULL
)
RETURNS public.expense_categories
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.update_expense_category(
    p_expense_category_id,
    p_name,
    p_color
  );
$$;

CREATE OR REPLACE FUNCTION public.delete_expense_category(
  p_expense_category_id uuid
)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.delete_expense_category(p_expense_category_id);
$$;

CREATE OR REPLACE FUNCTION public.create_funding_source(
  p_name text,
  p_source_type text DEFAULT 'personal',
  p_amount numeric DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS public.funding_sources
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.create_funding_source(
    p_name,
    p_source_type,
    p_amount,
    p_notes
  );
$$;

CREATE OR REPLACE FUNCTION public.update_funding_source(
  p_funding_source_id uuid,
  p_name text,
  p_source_type text DEFAULT 'personal',
  p_amount numeric DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS public.funding_sources
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.update_funding_source(
    p_funding_source_id,
    p_name,
    p_source_type,
    p_amount,
    p_notes
  );
$$;

CREATE OR REPLACE FUNCTION public.delete_funding_source(
  p_funding_source_id uuid
)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.delete_funding_source(p_funding_source_id);
$$;

CREATE OR REPLACE FUNCTION public.create_expense(
  p_category_id uuid,
  p_funding_source_id uuid,
  p_title text,
  p_amount numeric,
  p_currency text,
  p_expense_date date,
  p_notes text DEFAULT NULL
)
RETURNS public.expenses
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.create_expense(
    p_category_id,
    p_funding_source_id,
    p_title,
    p_amount,
    p_currency,
    p_expense_date,
    p_notes
  );
$$;

CREATE OR REPLACE FUNCTION public.update_expense(
  p_expense_id uuid,
  p_category_id uuid,
  p_funding_source_id uuid,
  p_title text,
  p_amount numeric,
  p_currency text,
  p_expense_date date,
  p_notes text DEFAULT NULL
)
RETURNS public.expenses
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.update_expense(
    p_expense_id,
    p_category_id,
    p_funding_source_id,
    p_title,
    p_amount,
    p_currency,
    p_expense_date,
    p_notes
  );
$$;

CREATE OR REPLACE FUNCTION public.delete_expense(p_expense_id uuid)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.delete_expense(p_expense_id);
$$;

CREATE OR REPLACE FUNCTION public.attach_receipt_to_expense(
  p_expense_id uuid,
  p_media_asset_id uuid,
  p_file_name text,
  p_mime_type text,
  p_ocr_extracted jsonb DEFAULT NULL
)
RETURNS public.expense_receipts
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.attach_receipt_to_expense(
    p_expense_id,
    p_media_asset_id,
    p_file_name,
    p_mime_type,
    p_ocr_extracted
  );
$$;

CREATE OR REPLACE FUNCTION public.create_finance_report(p_title text)
RETURNS public.finance_reports
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.create_finance_report(p_title);
$$;

CREATE OR REPLACE FUNCTION public.create_finance_share_link(
  p_report_id uuid,
  p_label text,
  p_expires_at timestamptz
)
RETURNS TABLE (
  share_link_id uuid,
  token text,
  expires_at timestamptz
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT *
  FROM private.create_finance_share_link(
    p_report_id,
    p_label,
    p_expires_at
  );
$$;

CREATE OR REPLACE FUNCTION public.revoke_finance_share_link(
  p_share_link_id uuid
)
RETURNS public.finance_share_links
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.revoke_finance_share_link(p_share_link_id);
$$;

CREATE OR REPLACE FUNCTION public.get_finance_summary()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.get_finance_summary();
$$;

-- This is the sole anonymous finance read path. It exposes only an immutable
-- report snapshot selected by a valid, unexpired, non-revoked raw token.
CREATE OR REPLACE FUNCTION public.access_finance_share(p_token text)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.access_finance_share(p_token);
$$;

-- ─── Read-only RLS; all writes are mediated by the RPCs above ───────────────

ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.funding_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_share_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_share_access_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.expense_categories,
  public.funding_sources,
  public.expenses,
  public.expense_receipts,
  public.finance_reports,
  public.finance_share_links,
  public.finance_share_access_events
FROM anon, authenticated;

GRANT SELECT ON TABLE
  public.expense_categories,
  public.funding_sources,
  public.expenses,
  public.expense_receipts,
  public.finance_reports,
  public.finance_share_links,
  public.finance_share_access_events
TO authenticated;

CREATE POLICY expense_categories_owner_select
ON public.expense_categories
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY funding_sources_owner_select
ON public.funding_sources
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY expenses_owner_select
ON public.expenses
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY expense_receipts_owner_select
ON public.expense_receipts
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY finance_reports_owner_select
ON public.finance_reports
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY finance_share_links_owner_select
ON public.finance_share_links
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY finance_share_access_events_owner_select
ON public.finance_share_access_events
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.finance_share_links l
    WHERE l.id = finance_share_access_events.share_link_id
      AND l.user_id = (SELECT auth.uid())
  )
);

-- ─── Explicit function privileges ───────────────────────────────────────────

REVOKE ALL ON FUNCTION private.create_expense_category(text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.update_expense_category(uuid, text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.delete_expense_category(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.create_funding_source(text, text, numeric, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.update_funding_source(uuid, text, text, numeric, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.delete_funding_source(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.assert_finance_references_owned(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.create_expense(
  uuid, uuid, text, numeric, text, date, text
) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.update_expense(
  uuid, uuid, uuid, text, numeric, text, date, text
) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.delete_expense(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.attach_receipt_to_expense(
  uuid, uuid, text, text, jsonb
) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.get_finance_summary()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.create_finance_report(text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.create_finance_share_link(
  uuid, text, timestamptz
) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.revoke_finance_share_link(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.access_finance_share(text)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.create_expense_category(text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.update_expense_category(uuid, text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.delete_expense_category(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.create_funding_source(text, text, numeric, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.update_funding_source(uuid, text, text, numeric, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.delete_funding_source(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.create_expense(
  uuid, uuid, text, numeric, text, date, text
) TO authenticated;
GRANT EXECUTE ON FUNCTION private.update_expense(
  uuid, uuid, uuid, text, numeric, text, date, text
) TO authenticated;
GRANT EXECUTE ON FUNCTION private.delete_expense(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.attach_receipt_to_expense(
  uuid, uuid, text, text, jsonb
) TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_finance_summary()
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.create_finance_report(text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.create_finance_share_link(
  uuid, text, timestamptz
) TO authenticated;
GRANT EXECUTE ON FUNCTION private.revoke_finance_share_link(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION private.access_finance_share(text)
  TO authenticated;

REVOKE ALL ON FUNCTION public.create_expense_category(text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_expense_category(uuid, text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_expense_category(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_funding_source(text, text, numeric, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_funding_source(uuid, text, text, numeric, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_funding_source(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_expense(
  uuid, uuid, text, numeric, text, date, text
) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_expense(
  uuid, uuid, uuid, text, numeric, text, date, text
) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_expense(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.attach_receipt_to_expense(
  uuid, uuid, text, text, jsonb
) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_finance_report(text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_finance_share_link(
  uuid, text, timestamptz
) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_finance_share_link(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_finance_summary()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.access_finance_share(text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_expense_category(text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_expense_category(uuid, text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_expense_category(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_funding_source(text, text, numeric, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_funding_source(uuid, text, text, numeric, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_funding_source(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_expense(
  uuid, uuid, text, numeric, text, date, text
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_expense(
  uuid, uuid, uuid, text, numeric, text, date, text
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_expense(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.attach_receipt_to_expense(
  uuid, uuid, text, text, jsonb
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_finance_report(text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_finance_share_link(
  uuid, text, timestamptz
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_finance_share_link(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_finance_summary()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.access_finance_share(text)
  TO anon, authenticated;
