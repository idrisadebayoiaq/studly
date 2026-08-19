import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchMyResultSets, getMyAcademicSummary } from '@/services/results';
import { calculateWeightedCGPA, formatGPA } from '@/lib/gpa-calculations';
import { SourceBadge } from '@/components/results/ResultWidgets';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';

export default function ResultsHomeScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const results = useQuery({
    queryKey: ['results', user?.id],
    queryFn: () => fetchMyResultSets(user!.id),
    enabled: Boolean(user),
  });
  const summary = useQuery({
    queryKey: ['academic-summary', user?.id],
    queryFn: getMyAcademicSummary,
    enabled: Boolean(user),
    retry: false,
  });
  if (results.isLoading) return <LoadingScreen />;
  const localCGPA = calculateWeightedCGPA(results.data ?? []);
  const gpa = summary.data?.gpa.weighted_cgpa ?? localCGPA.cgpa;
  const credits = summary.data?.gpa.cumulative_credits ?? localCGPA.totalCredits;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={results.isRefetching}
          onRefresh={() => {
            results.refetch();
            summary.refetch();
          }}
        />
      }>
      <Card style={styles.summary}>
        <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>WEIGHTED CGPA</Text>
        <Text style={[styles.cgpa, { color: colors.primary }]}>{formatGPA(gpa)}</Text>
        <Text style={{ color: colors.textSecondary }}>{credits} cumulative credits</Text>
        {summary.isError ? (
          <Text style={{ color: colors.textMuted, fontSize: FontSize.xs }}>
            Offline/client preview shown; the server summary remains authoritative.
          </Text>
        ) : null}
      </Card>

      <View style={styles.actions}>
        <Button title="Add result" onPress={() => router.push('/results/create')} style={styles.action} />
        <Button title="Journey" variant="secondary" onPress={() => router.push('/results/journey')} style={styles.action} />
        <Button title="Reports" variant="secondary" onPress={() => router.push('/results/report')} style={styles.action} />
      </View>

      <Text style={[styles.heading, { color: colors.text }]}>Semester results</Text>
      {(results.data ?? []).map((result) => (
        <Pressable key={result.id} onPress={() => router.push(`/results/${result.id}`)}>
          <Card style={styles.resultCard}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text style={[styles.resultTitle, { color: colors.text }]}>{result.title}</Text>
                <Text style={{ color: colors.textSecondary }}>
                  {result.session_name ?? 'Academic session'} · {result.semester_name ?? 'Semester'} ·{' '}
                  {result.total_credits} credits
                </Text>
              </View>
              <Text style={[styles.resultGpa, { color: colors.primary }]}>{formatGPA(result.semester_gpa)}</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </View>
            <SourceBadge source={result.source_type} verificationStatus={result.verification_status} />
          </Card>
        </Pressable>
      ))}
      {!results.data?.length ? (
        <Card style={styles.empty}>
          <Ionicons name="school-outline" size={34} color={colors.textMuted} />
          <Text style={{ color: colors.text, fontWeight: '800' }}>No semester results yet</Text>
          <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>
            Add a personal result. It will always be clearly marked student entered and unverified.
          </Text>
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  summary: { alignItems: 'center', gap: Spacing.xs },
  cgpa: { fontSize: 48, fontWeight: '900' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  action: { flexGrow: 1, paddingHorizontal: Spacing.md },
  heading: { fontSize: FontSize.lg, fontWeight: '800' },
  resultCard: { gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  resultTitle: { fontSize: FontSize.md, fontWeight: '800' },
  resultGpa: { fontSize: FontSize.xl, fontWeight: '900' },
  empty: { alignItems: 'center', gap: Spacing.sm },
});
