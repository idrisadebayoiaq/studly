-- Phase 12 follow-up: receipt OCR review and private share helper boundary.

CREATE OR REPLACE FUNCTION private.review_expense_receipt(
  p_receipt_id uuid,
  p_review_status text,
  p_ocr_extracted jsonb DEFAULT NULL
)
RETURNS public.expense_receipts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $$
DECLARE
  v_result public.expense_receipts;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_review_status NOT IN ('accepted', 'rejected', 'skipped') THEN
    RAISE EXCEPTION 'Invalid receipt review status';
  END IF;
  UPDATE public.expense_receipts
  SET
    ocr_review_status = p_review_status,
    ocr_extracted = coalesce(p_ocr_extracted, ocr_extracted)
  WHERE id = p_receipt_id
    AND user_id = auth.uid()
  RETURNING * INTO v_result;
  IF v_result.id IS NULL THEN
    RAISE EXCEPTION 'Receipt not found';
  END IF;
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_expense_receipt(
  p_receipt_id uuid,
  p_review_status text,
  p_ocr_extracted jsonb DEFAULT NULL
)
RETURNS public.expense_receipts
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.review_expense_receipt(
    p_receipt_id,
    p_review_status,
    p_ocr_extracted
  );
$$;

CREATE OR REPLACE FUNCTION public.access_finance_share(p_token text)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public, private
AS $$
  SELECT private.access_finance_share(p_token);
$$;

REVOKE ALL ON FUNCTION private.review_expense_receipt(uuid, text, jsonb)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.review_expense_receipt(uuid, text, jsonb)
  TO authenticated;
REVOKE ALL ON FUNCTION public.review_expense_receipt(uuid, text, jsonb)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_expense_receipt(uuid, text, jsonb)
  TO authenticated;

GRANT EXECUTE ON FUNCTION private.access_finance_share(text)
  TO anon, authenticated;
