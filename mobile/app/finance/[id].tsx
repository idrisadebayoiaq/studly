import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { attachReceiptToExpense, fetchMyExpenses, reviewExpenseReceipt } from '@/services/finance';
import { uploadMedia } from '@/services/storage';
import { withAppLockSuppressed } from '@/lib/app-lock-gate';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { VerificationBadge } from '@/components/finance/VerificationBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export default function ExpenseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const message = useActionMessage();
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const expenses = useQuery({
    queryKey: ['finance-expenses', user?.id],
    queryFn: () => fetchMyExpenses(user!.id),
    enabled: Boolean(user && id),
  });

  if (expenses.isLoading) return <LoadingScreen />;
  const expense = expenses.data?.find((item) => item.id === id);
  if (!expense) {
    return <Text style={{ color: colors.error, padding: Spacing.md }}>Expense not found.</Text>;
  }

  const attachReceipt = async () => {
    if (!user) return;
    await withAppLockSuppressed(async () => {
      const picked = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        type: ['application/pdf', 'image/*'],
      });
      if (picked.canceled || !picked.assets[0]) return;
      const file = picked.assets[0];
      setUploading(true);
      try {
        const asset = await uploadMedia({
          uri: file.uri,
          userId: user.id,
          purpose: 'document',
          mediaType: file.mimeType?.startsWith('image/') ? 'image' : 'document',
          mimeType: file.mimeType ?? 'application/octet-stream',
          fileName: file.name,
          fileSize: file.size,
        });
        await attachReceiptToExpense(
          expense.id,
          asset.id,
          file.name,
          file.mimeType ?? 'application/octet-stream'
        );
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['finance-expenses'] }),
          queryClient.invalidateQueries({ queryKey: ['finance-summary'] }),
        ]);
        message.success('Receipt attached', 'A receipt is evidence, not independent verification.');
      } catch (error) {
        message.error('Could not attach receipt', error instanceof Error ? error.message : 'Try again.');
      } finally {
        setUploading(false);
      }
    });
  };

  const reviewReceipt = async (status: 'accepted' | 'rejected' | 'skipped') => {
    if (!expense.receipt) return;
    try {
      await reviewExpenseReceipt(expense.receipt.id, status);
      await queryClient.invalidateQueries({ queryKey: ['finance-expenses'] });
      message.success('Receipt review saved');
    } catch (error) {
      message.error('Could not review receipt', error instanceof Error ? error.message : 'Try again.');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <VerificationBadge status={expense.verification_status} />
      <Card style={styles.summary}>
        <Text style={[styles.title, { color: colors.text }]}>{expense.title}</Text>
        <Text style={[styles.amount, { color: colors.primary }]}>
          {formatMoney(expense.amount, expense.currency)}
        </Text>
        <Text style={{ color: colors.textSecondary }}>
          {new Date(expense.expense_date).toLocaleDateString()}
        </Text>
      </Card>

      <Card style={styles.details}>
        <DetailRow label="Category" value={expense.category?.name ?? 'Uncategorised'} />
        <DetailRow label="Funding source" value={expense.funding_source?.name ?? 'Not specified'} />
        <DetailRow label="Currency" value={expense.currency} />
        <DetailRow
          label="Receipt"
          value={expense.receipt?.file_name ?? (expense.receipt ? 'Attached' : 'Not attached')}
        />
      </Card>
      {expense.verification_status !== 'verified' ? (
        <Button
          title={expense.receipt ? 'Replace receipt' : 'Attach receipt or PDF'}
          variant="secondary"
          loading={uploading}
          onPress={attachReceipt}
        />
      ) : null}
      {expense.receipt?.ocr_review_status === 'pending' ? (
        <Card style={styles.details}>
          <Text style={[styles.heading, { color: colors.text }]}>OCR review</Text>
          <Text style={{ color: colors.textSecondary }}>
            Review extracted receipt details before accepting them. Acceptance does not mark payment verified.
          </Text>
          <View style={styles.reviewActions}>
            <Button title="Accept" onPress={() => reviewReceipt('accepted')} style={styles.flex} />
            <Button title="Reject" variant="danger" onPress={() => reviewReceipt('rejected')} style={styles.flex} />
          </View>
        </Card>
      ) : null}

      {expense.notes ? (
        <Card style={styles.details}>
          <Text style={[styles.heading, { color: colors.text }]}>Notes</Text>
          <Text style={{ color: colors.textSecondary }}>{expense.notes}</Text>
        </Card>
      ) : null}

      <Card style={styles.details}>
        <Text style={[styles.heading, { color: colors.text }]}>Verification</Text>
        <VerificationBadge status={expense.verification_status} />
        <Text style={{ color: colors.textSecondary }}>
          {expense.verification_status === 'verified'
            ? `Verified${expense.verified_at ? ` on ${new Date(expense.verified_at).toLocaleDateString()}` : ''}.`
            : expense.verification_status === 'receipt_attached'
              ? 'A receipt is attached, but this expense has not been independently verified.'
              : 'This expense was entered by the student and has no attached verification evidence.'}
        </Text>
      </Card>
    </ScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Text style={{ color: colors.textSecondary }}>{label}</Text>
      <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  summary: { alignItems: 'center', gap: Spacing.sm },
  title: { fontSize: FontSize.xl, fontWeight: '800', textAlign: 'center' },
  amount: { fontSize: 40, fontWeight: '900' },
  details: { gap: Spacing.md },
  heading: { fontSize: FontSize.md, fontWeight: '800' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  value: { flex: 1, textAlign: 'right', fontWeight: '700' },
  reviewActions: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
});
