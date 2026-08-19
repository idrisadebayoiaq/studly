export type VerificationStatus = 'self_reported' | 'receipt_attached' | 'verified';
export type OcrReviewStatus = 'pending' | 'accepted' | 'rejected' | 'skipped';
export type FundingSourceType = 'personal' | 'scholarship' | 'family' | 'loan' | 'grant' | 'other';

export type ExpenseCategory = {
  id: string;
  user_id: string;
  name: string;
  color: string | null;
  created_at: string;
};

export type FundingSource = {
  id: string;
  user_id: string;
  name: string;
  source_type: FundingSourceType;
  amount: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ExpenseReceipt = {
  id: string;
  expense_id: string;
  user_id: string;
  media_asset_id: string | null;
  file_name: string | null;
  mime_type: string | null;
  ocr_extracted: Record<string, unknown> | null;
  ocr_review_status: OcrReviewStatus;
  created_at: string;
};

export type Expense = {
  id: string;
  user_id: string;
  category_id: string | null;
  funding_source_id: string | null;
  title: string;
  amount: number;
  currency: string;
  expense_date: string;
  notes: string | null;
  verification_status: VerificationStatus;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
  category?: ExpenseCategory | null;
  funding_source?: FundingSource | null;
  receipt?: ExpenseReceipt | null;
};

export type FinanceSummary = {
  total_spent: number;
  expense_count: number;
  by_category: Array<{ category_id: string | null; category_name: string; total: number; count: number }>;
  by_month: Array<{ month: string; total: number; count: number }>;
  funding_total: number;
};

export type FinanceReport = {
  id: string;
  user_id: string;
  title: string;
  snapshot: {
    generated_at: string;
    summary: FinanceSummary;
    expenses: Expense[];
  };
  created_at: string;
};

export type FinanceShareLink = {
  id: string;
  user_id: string;
  report_id: string;
  label: string | null;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
};

export type ExpenseInput = {
  category_id?: string | null;
  funding_source_id?: string | null;
  title: string;
  amount: number;
  currency?: string;
  expense_date: string;
  notes?: string | null;
};

export type CategoryInput = { name: string; color?: string | null };
export type FundingInput = {
  name: string;
  source_type?: FundingSourceType;
  amount?: number | null;
  notes?: string | null;
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  self_reported: 'SELF REPORTED',
  receipt_attached: 'RECEIPT ATTACHED',
  verified: 'VERIFIED',
};
