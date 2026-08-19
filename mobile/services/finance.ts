import { supabase } from '@/lib/supabase';
import { sumCurrencyTotals } from '@/lib/finance-calculations';
import type {
  CategoryInput,
  Expense,
  ExpenseCategory,
  ExpenseInput,
  FinanceReport,
  FinanceShareLink,
  FinanceSummary,
  FundingInput,
  FundingSource,
} from '@/types/finance';

type UntypedClient = {
  from: (table: string) => any;
  rpc: (name: string, args?: Record<string, unknown>) => PromiseLike<{
    data: unknown;
    error: { message: string } | null;
  }>;
};
const db = supabase as unknown as UntypedClient;

async function rpc<T>(name: string, args: Record<string, unknown> = {}) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(error.message);
  return (Array.isArray(data) ? data[0] : data) as T;
}

const expenseSelect =
  '*, category:expense_categories(*), funding_source:funding_sources(*), receipt:expense_receipts(*)';

export async function fetchMyExpenses(userId: string) {
  const { data, error } = await db
    .from('expenses')
    .select(expenseSelect)
    .eq('user_id', userId)
    .order('expense_date', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Expense[];
}

export async function fetchMyCategories(userId: string) {
  const { data, error } = await db
    .from('expense_categories')
    .select('id, user_id, name, color, created_at')
    .eq('user_id', userId)
    .order('name');
  if (error) throw error;
  return (data ?? []) as ExpenseCategory[];
}

export async function fetchMyFundingSources(userId: string) {
  const { data, error } = await db
    .from('funding_sources')
    .select('id, user_id, name, source_type, amount, notes, created_at, updated_at')
    .eq('user_id', userId)
    .order('name');
  if (error) throw error;
  return (data ?? []) as FundingSource[];
}

export async function getFinanceSummary() {
  const raw = await rpc<{
    expense_count?: number;
    totals_by_currency?: Array<{ currency: string; total_amount: number }>;
    totals_by_category?: Array<{
      category_id: string | null;
      category_name: string;
      total_amount: number;
      expense_count: number;
    }>;
  }>('get_finance_summary');
  const totals = raw.totals_by_currency ?? [];
  return {
    total_spent: sumCurrencyTotals(totals),
    expense_count: Number(raw.expense_count ?? 0),
    by_category: (raw.totals_by_category ?? []).map((row) => ({
      category_id: row.category_id,
      category_name: row.category_name,
      total: Number(row.total_amount),
      count: Number(row.expense_count),
    })),
    by_month: [],
    funding_total: 0,
  } satisfies FinanceSummary;
}

export const createExpenseCategory = (input: CategoryInput) =>
  rpc<ExpenseCategory>('create_expense_category', {
    p_name: input.name.trim(),
    p_color: input.color ?? null,
  });

export const updateExpenseCategory = (id: string, input: CategoryInput) =>
  rpc<ExpenseCategory>('update_expense_category', {
    p_expense_category_id: id,
    p_name: input.name.trim(),
    p_color: input.color ?? null,
  });

export const deleteExpenseCategory = (id: string) =>
  rpc('delete_expense_category', { p_expense_category_id: id });

export const createFundingSource = (input: FundingInput) =>
  rpc<FundingSource>('create_funding_source', {
    p_name: input.name.trim(),
    p_source_type: input.source_type ?? 'personal',
    p_amount: input.amount ?? null,
    p_notes: input.notes?.trim() || null,
  });

export const updateFundingSource = (id: string, input: FundingInput) =>
  rpc<FundingSource>('update_funding_source', {
    p_funding_source_id: id,
    p_name: input.name.trim(),
    p_source_type: input.source_type ?? 'personal',
    p_amount: input.amount ?? null,
    p_notes: input.notes?.trim() || null,
  });

export const deleteFundingSource = (id: string) =>
  rpc('delete_funding_source', { p_funding_source_id: id });

export const createExpense = (input: ExpenseInput) =>
  rpc<Expense>('create_expense', {
    p_category_id: input.category_id ?? null,
    p_funding_source_id: input.funding_source_id ?? null,
    p_title: input.title.trim(),
    p_amount: input.amount,
    p_currency: input.currency ?? 'NGN',
    p_expense_date: input.expense_date,
    p_notes: input.notes?.trim() || null,
  });

export const updateExpense = (id: string, input: ExpenseInput) =>
  rpc<Expense>('update_expense', {
    p_expense_id: id,
    p_category_id: input.category_id ?? null,
    p_funding_source_id: input.funding_source_id ?? null,
    p_title: input.title.trim(),
    p_amount: input.amount,
    p_currency: input.currency ?? 'NGN',
    p_expense_date: input.expense_date,
    p_notes: input.notes?.trim() || null,
  });

export const deleteExpense = (id: string) =>
  rpc('delete_expense', { p_expense_id: id });

export const attachReceiptToExpense = (
  expenseId: string,
  mediaAssetId: string,
  fileName: string,
  mimeType: string,
  ocrExtracted?: Record<string, unknown> | null
) =>
  rpc('attach_receipt_to_expense', {
    p_expense_id: expenseId,
    p_media_asset_id: mediaAssetId,
    p_file_name: fileName,
    p_mime_type: mimeType,
    p_ocr_extracted: ocrExtracted ?? null,
  });

export const reviewExpenseReceipt = (
  receiptId: string,
  status: 'accepted' | 'rejected' | 'skipped',
  ocrExtracted?: Record<string, unknown> | null
) =>
  rpc('review_expense_receipt', {
    p_receipt_id: receiptId,
    p_review_status: status,
    p_ocr_extracted: ocrExtracted ?? null,
  });

export async function fetchMyFinanceReports(userId: string) {
  const { data, error } = await db
    .from('finance_reports')
    .select('id, user_id, title, snapshot, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as FinanceReport[];
}

export const createFinanceReport = (title: string) =>
  rpc<FinanceReport>('create_finance_report', { p_title: title.trim() });

export const createFinanceShareLink = (
  reportId: string,
  label: string | null,
  expiresAt: string
) =>
  rpc<{ share_link_id: string; token: string; expires_at: string }>('create_finance_share_link', {
    p_report_id: reportId,
    p_label: label?.trim() || null,
    p_expires_at: expiresAt,
  });

export const revokeFinanceShareLink = (shareLinkId: string) =>
  rpc('revoke_finance_share_link', { p_share_link_id: shareLinkId });

export async function fetchMyShareLinks(userId: string) {
  const { data, error } = await db
    .from('finance_share_links')
    .select('*, report:finance_reports(title)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as FinanceShareLink[];
}
