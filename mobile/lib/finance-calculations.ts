export function sumCurrencyTotals(
  totals: Array<{ currency?: string; total_amount: number | string }>
) {
  return totals.reduce((sum, row) => sum + Number(row.total_amount || 0), 0);
}

export function remainingBudget(budget: number, spent: number) {
  if (!Number.isFinite(budget) || !Number.isFinite(spent)) return 0;
  return budget - spent;
}
