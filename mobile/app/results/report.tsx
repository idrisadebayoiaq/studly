import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { createResultReport, fetchMyResultReports } from '@/services/results';
import { calculateWeightedCGPA, formatGPA } from '@/lib/gpa-calculations';
import { SourceBadge } from '@/components/results/ResultWidgets';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';
import type { ResultReport, ResultSet } from '@/types/results';

function reportLabel(report: ResultReport) {
  const generatedAt = report.snapshot?.generated_at ?? report.created_at;
  return `Snapshot · ${new Date(generatedAt).toLocaleDateString()}`;
}

function snapshotSets(report: ResultReport) {
  return (report.snapshot?.result_sets ?? []).map((row) => {
    const set = row as ResultSet;
    const items = (row as { items?: Array<{ credit_units: number; grade_points: number }> }).items ?? [];
    const totalCredits = items.reduce((sum, item) => sum + Number(item.credit_units), 0);
    const totalQualityPoints = items.reduce(
      (sum, item) => sum + Number(item.credit_units) * Number(item.grade_points),
      0
    );
    return {
      id: set.id,
      title: set.title,
      semester_name: set.semester_name,
      source_type: set.source_type,
      verification_status: set.verification_status,
      total_credits: totalCredits,
      total_quality_points: totalQualityPoints,
      semester_gpa: totalCredits ? totalQualityPoints / totalCredits : Number(set.semester_gpa ?? 0),
    };
  });
}

function snapshotCgpa(report: ResultReport) {
  const sets = snapshotSets(report);
  if (sets.length) return calculateWeightedCGPA(sets).cgpa;
  const cumulative = report.snapshot?.summary?.cumulative ?? [];
  const preferred =
    cumulative.find((row) => row.source_type === 'institution_verified') ??
    cumulative.find((row) => row.source_type === 'student_entered');
  return preferred?.cgpa ?? 0;
}

export default function ResultReportScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const message = useActionMessage();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const reports = useQuery({
    queryKey: ['result-reports', user?.id],
    queryFn: () => fetchMyResultReports(user!.id),
    enabled: Boolean(user),
  });
  const create = async () => {
    setSaving(true);
    try {
      const report = await createResultReport();
      setSelectedId(report.id);
      await queryClient.invalidateQueries({ queryKey: ['result-reports'] });
      message.success('Report snapshot created');
    } catch (error) {
      message.error('Could not create report', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };
  if (reports.isLoading) return <LoadingScreen />;
  const active =
    reports.data?.find((report) => report.id === selectedId) ?? reports.data?.[0] ?? null;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text }]}>Immutable result reports</Text>
      <Text style={{ color: colors.textSecondary }}>
        Create a point-in-time snapshot of all semester results. Reports preserve source and verification labels.
      </Text>
      <Button title="Create report snapshot" onPress={create} loading={saving} />
      {(reports.data ?? []).map((report) => (
        <Button
          key={report.id}
          title={reportLabel(report)}
          variant={active?.id === report.id ? 'primary' : 'secondary'}
          onPress={() => setSelectedId(report.id)}
        />
      ))}
      {active ? (
        <Card style={styles.report}>
          <Text style={[styles.reportTitle, { color: colors.text }]}>{reportLabel(active)}</Text>
          <Text style={{ color: colors.textSecondary }}>
            Generated {new Date(active.snapshot?.generated_at ?? active.created_at).toLocaleString()}
          </Text>
          <Text style={[styles.gpa, { color: colors.primary }]}>CGPA {formatGPA(snapshotCgpa(active))}</Text>
          {snapshotSets(active).map((result) => (
            <Card key={result.id} style={styles.snapshotRow}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>
                {result.title} · {result.semester_name ?? 'Semester'}
              </Text>
              <Text style={{ color: colors.textSecondary }}>
                GPA {formatGPA(result.semester_gpa)} · {result.total_credits} credits
              </Text>
              <SourceBadge source={result.source_type} verificationStatus={result.verification_status} />
            </Card>
          ))}
        </Card>
      ) : (
        <Text style={{ color: colors.textMuted, textAlign: 'center' }}>No reports created yet.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  report: { gap: Spacing.md },
  reportTitle: { fontSize: FontSize.xl, fontWeight: '900' },
  gpa: { fontSize: FontSize.xxl, fontWeight: '900' },
  snapshotRow: { gap: Spacing.xs },
});
