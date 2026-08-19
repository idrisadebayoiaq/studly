import { remainingBudget, sumCurrencyTotals } from '@/lib/finance-calculations';

describe('sumCurrencyTotals', () => {
  it('sums amounts across currencies', () => {
    expect(
      sumCurrencyTotals([
        { currency: 'NGN', total_amount: 1500 },
        { currency: 'USD', total_amount: '20' },
      ])
    ).toBe(1520);
  });

  it('returns 0 for empty list', () => {
    expect(sumCurrencyTotals([])).toBe(0);
  });
});

describe('remainingBudget', () => {
  it('subtracts spent from budget', () => {
    expect(remainingBudget(10000, 2500)).toBe(7500);
  });

  it('returns 0 for non-finite values', () => {
    expect(remainingBudget(NaN, 10)).toBe(0);
  });
});
