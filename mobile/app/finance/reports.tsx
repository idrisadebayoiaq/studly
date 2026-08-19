import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { useConfirmDialog } from '@/contexts/ConfirmDialogContext';
import {
  createFinanceReport,
  fetchMyFinanceReports,
  fetchMyShareLinks,
  revokeFinanceShareLink,
} from '@/services/finance';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';
import type { FinanceReport, FinanceShareLink } from '@/types/finance';

function formatMoney(amount: number) {
  try {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(amount);
  } catch {
    return amount.toLocaleString();
  }
}

function reportTitle(report: FinanceReport) {
  return report.title || `Report · ${new Date(report.created_at).toLocaleDateString()}`;
}

function shareStatus(link: FinanceShareLink) {
  if (link.revoked_at) return 'Revoked';
  if (new Date(link.expires_at) <= new Date()) return 'Expired';
  return 'Active';
}

export default function FinanceReportsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const message = useActionMessage();
  const dialog = useConfirmDialog();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  const reports = useQuery({
    queryKey: ['finance-reports', user?.id],
    queryFn: () => fetchMyFinanceReports(user!.id),
    enabled: Boolean(user),
  });
  const shareLinks = useQuery({
    queryKey: ['finance-share-links', user?.id],
    queryFn: () => fetchMyShareLinks(user!.id),
    enabled: Boolean(user),
  });

  if (reports.isLoading || shareLinks.isLoading) return <LoadingScreen />;

  const activeReport =
    reports.data?.find((report) => report.id === selectedReportId) ?? reports.data?.[0] ?? null;

  const createReport = async () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setCreating(true);
    try {
      const report = await createFinanceReport(trimmed);
      setTitle('');
      setSelectedReportId(report.id);
      await queryClient.invalidateQueries({ queryKey: ['finance-reports'] });
      message.success('Finance report created');
    } catch (error) {
      message.error('Could not create report', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setCreating(false);
    }
  };

  const revokeLink = (link: FinanceShareLink) =>
    dialog.confirm({
      title: 'Revoke share link?',
      message: 'Anyone with this link will lose access immediately.',
      destructive: true,
      confirmLabel: 'Revoke',
      onConfirm: async () => {
        try {
          await revokeFinanceShareLink(link.id);
          await queryClient.invalidateQueries({ queryKey: ['finance-share-links'] });
          message.success('Share link revoked');
        } catch (error) {
          message.error('Could not revoke link', error instanceof Error ? error.message : 'Try again.');
        }
      },
    });

  const exportPdf = async (report: FinanceReport) => {
    try {
      const rows = report.snapshot.expenses
        .map(
          (expense) =>
            `<tr><td>${expense.expense_date}</td><td>${expense.title}</td><td>${expense.currency} ${Number(expense.amount).toFixed(2)}</td><td>${expense.verification_status.replaceAll('_', ' ')}</td></tr>`
        )
        .join('');
      const { uri } = await Print.printToFileAsync({
        html: `<html><body><h1>${report.title}</h1><p>Generated ${new Date(report.snapshot.generated_at).toLocaleString()}</p><h2>Total: ${formatMoney(report.snapshot.summary.total_spent)}</h2><table border="1" cellspacing="0" cellpadding="8"><thead><tr><th>Date</th><th>Expense</th><th>Amount</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table><p>Receipt attached is not independent verification.</p></body></html>`,
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: report.title });
      }
    } catch (error) {
      message.error('Could not export PDF', error instanceof Error ? error.message : 'Try again.');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <Text style={[styles.heading, { color: colors.text }]}>Finance reports</Text>
      <Text style={{ color: colors.textSecondary }}>
        Create a point-in-time snapshot of your spending summary and expenses.
      </Text>

      <Input
        label="Report title"
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Semester 1 spending"
      />
      <Button title="Create report" onPress={createReport} loading={creating} disabled={!title.trim()} />

      {(reports.data ?? []).map((report) => (
        <Pressable key={report.id} onPress={() => setSelectedReportId(report.id)}>
          <Card
            style={
              activeReport?.id === report.id
                ? { gap: Spacing.sm, borderColor: colors.primary }
                : styles.reportCard
            }>
            <Text style={[styles.reportTitle, { color: colors.text }]}>{reportTitle(report)}</Text>
            <Text style={{ color: colors.textSecondary }}>
              {formatMoney(report.snapshot.summary.total_spent)} · {report.snapshot.summary.expense_count}{' '}
              expenses
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: FontSize.xs }}>
              Generated {new Date(report.snapshot.generated_at).toLocaleString()}
            </Text>
            <Button
              title="Create share link"
              variant="secondary"
              onPress={() => router.push(`/finance/share?reportId=${report.id}`)}
            />
            <Button title="Export PDF" variant="ghost" onPress={() => exportPdf(report)} />
          </Card>
        </Pressable>
      ))}

      {!reports.data?.length ? (
        <Text style={{ color: colors.textMuted, textAlign: 'center' }}>No reports created yet.</Text>
      ) : null}

      <Text style={[styles.heading, { color: colors.text }]}>Share links</Text>
      {(shareLinks.data ?? []).map((link) => {
        const status = shareStatus(link);
        const reportName =
          (link as FinanceShareLink & { report?: { title?: string } }).report?.title ??
          'Finance report';
        return (
          <Card key={link.id} style={styles.shareCard}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text style={[styles.reportTitle, { color: colors.text }]}>
                  {link.label ?? reportName}
                </Text>
                <Text style={{ color: colors.textSecondary }}>
                  {status} · expires {new Date(link.expires_at).toLocaleDateString()}
                </Text>
              </View>
              {status === 'Active' ? (
                <Button title="Revoke" variant="danger" onPress={() => revokeLink(link)} />
              ) : null}
            </View>
          </Card>
        );
      })}

      {!shareLinks.data?.length ? (
        <Text style={{ color: colors.textMuted, textAlign: 'center' }}>No share links yet.</Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  heading: { fontSize: FontSize.lg, fontWeight: '800' },
  reportCard: { gap: Spacing.sm },
  reportTitle: { fontSize: FontSize.md, fontWeight: '800' },
  shareCard: { gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
});
