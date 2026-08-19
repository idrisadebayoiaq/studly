import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchMyExpenses, getFinanceSummary } from '@/services/finance';
import { VerificationBadge } from '@/components/finance/VerificationBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';

function formatMoney(amount: number, currency = 'NGN') {
  try {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export default function FinanceHomeScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const expenses = useQuery({
    queryKey: ['finance-expenses', user?.id],
    queryFn: () => fetchMyExpenses(user!.id),
    enabled: Boolean(user),
  });
  const summary = useQuery({
    queryKey: ['finance-summary', user?.id],
    queryFn: getFinanceSummary,
    enabled: Boolean(user),
  });

  if (expenses.isLoading || summary.isLoading) return <LoadingScreen />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={expenses.isRefetching || summary.isRefetching}
          onRefresh={() => {
            expenses.refetch();
            summary.refetch();
          }}
        />
      }>
      <Card style={styles.summary}>
        <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>TOTAL SPENT</Text>
        <Text style={[styles.total, { color: colors.primary }]}>
          {formatMoney(summary.data?.total_spent ?? 0)}
        </Text>
        <View style={styles.summaryRow}>
          <Text style={{ color: colors.textSecondary }}>
            {summary.data?.expense_count ?? 0} expenses
          </Text>
          <Text style={{ color: colors.textSecondary }}>
            {formatMoney(summary.data?.funding_total ?? 0)} funding
          </Text>
        </View>
      </Card>

      <View style={styles.actions}>
        <Button title="Add expense" onPress={() => router.push('/finance/create')} style={styles.action} />
        <Button
          title="Reports"
          variant="secondary"
          onPress={() => router.push('/finance/reports')}
          style={styles.action}
        />
        <Button
          title="Setup"
          variant="secondary"
          onPress={() => router.push('/finance/settings')}
          style={styles.action}
        />
      </View>

      <Text style={[styles.heading, { color: colors.text }]}>Recent expenses</Text>
      {(expenses.data ?? []).map((expense) => (
        <Pressable key={expense.id} onPress={() => router.push(`/finance/${expense.id}`)}>
          <Card style={styles.expenseCard}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text style={[styles.expenseTitle, { color: colors.text }]} numberOfLines={1}>
                  {expense.title}
                </Text>
                <Text style={{ color: colors.textSecondary }}>
                  {expense.category?.name ?? 'Uncategorised'} ·{' '}
                  {new Date(expense.expense_date).toLocaleDateString()}
                </Text>
              </View>
              <Text style={[styles.amount, { color: colors.text }]}>
                {formatMoney(expense.amount, expense.currency)}
              </Text>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </View>
            <VerificationBadge status={expense.verification_status} />
          </Card>
        </Pressable>
      ))}

      {!expenses.data?.length ? (
        <Card style={styles.empty}>
          <Ionicons name="wallet-outline" size={36} color={colors.textMuted} />
          <Text style={[styles.expenseTitle, { color: colors.text }]}>No expenses yet</Text>
          <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>
            Add your first expense to start tracking student spending.
          </Text>
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  summary: { alignItems: 'center', gap: Spacing.sm },
  eyebrow: { fontSize: FontSize.sm, fontWeight: '800' },
  total: { fontSize: 40, fontWeight: '900' },
  summaryRow: { width: '100%', flexDirection: 'row', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  action: { flexGrow: 1, paddingHorizontal: Spacing.md },
  heading: { fontSize: FontSize.lg, fontWeight: '800' },
  expenseCard: { gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  expenseTitle: { fontSize: FontSize.md, fontWeight: '800' },
  amount: { fontSize: FontSize.md, fontWeight: '900' },
  empty: { alignItems: 'center', gap: Spacing.sm },
});
