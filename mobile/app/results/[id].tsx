import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { useConfirmDialog } from '@/contexts/ConfirmDialogContext';
import { deleteStudentResultSet, fetchResultSet } from '@/services/results';
import { formatGPA } from '@/lib/gpa-calculations';
import { SourceBadge } from '@/components/results/ResultWidgets';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';
import { isStudentEditable } from '@/types/results';

export default function ResultDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const message = useActionMessage();
  const dialog = useConfirmDialog();
  const result = useQuery({
    queryKey: ['result', id],
    queryFn: () => fetchResultSet(id, user?.id),
    enabled: Boolean(id),
  });
  if (result.isLoading) return <LoadingScreen />;
  if (!result.data) {
    return <Text style={{ color: colors.error, padding: Spacing.md }}>Result not found.</Text>;
  }
  const data = result.data;
  const editable = isStudentEditable(data);

  const remove = () =>
    dialog.confirm({
      title: 'Delete result?',
      message: 'This permanently deletes this student-entered semester result.',
      destructive: true,
      confirmLabel: 'Delete',
      onConfirm: async () => {
        try {
          await deleteStudentResultSet(data.id, user?.id);
          await queryClient.invalidateQueries({ queryKey: ['results'] });
          message.success('Result deleted');
          router.replace('/results');
        } catch (error) {
          message.error('Could not delete result', error instanceof Error ? error.message : 'Try again.');
        }
      },
    });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <SourceBadge source={data.source_type} verificationStatus={data.verification_status} />
      <Card style={styles.summary}>
        <Text style={{ color: colors.textSecondary }}>{data.session_name ?? 'Academic session'}</Text>
        <Text style={[styles.title, { color: colors.text }]}>{data.title}</Text>
        <Text style={[styles.gpa, { color: colors.primary }]}>{formatGPA(data.semester_gpa)}</Text>
        <Text style={{ color: colors.textSecondary }}>
          {data.total_credits} credits · {Number(data.total_quality_points).toFixed(2)} quality points
        </Text>
      </Card>
      <Text style={[styles.heading, { color: colors.text }]}>Course results</Text>
      {data.items.map((item) => (
        <Card key={item.id} style={styles.item}>
          <View style={styles.flex}>
            <Text style={{ color: colors.primary, fontWeight: '900' }}>{item.course_code}</Text>
            <Text style={{ color: colors.text, fontWeight: '700' }}>{item.course_title}</Text>
            <Text style={{ color: colors.textSecondary }}>
              {item.credit_units} credits · Score {item.score}
            </Text>
          </View>
          <View style={styles.grade}>
            <Text style={{ color: colors.text, fontSize: FontSize.xl, fontWeight: '900' }}>{item.letter_grade}</Text>
            <Text style={{ color: colors.textSecondary }}>{Number(item.grade_points).toFixed(2)}</Text>
          </View>
        </Card>
      ))}
      {editable ? (
        <View style={styles.actions}>
          <Button title="Edit result" onPress={() => router.push(`/results/edit/${data.id}`)} style={styles.flex} />
          <Button title="Delete" variant="danger" onPress={remove} style={styles.flex} />
        </View>
      ) : (
        <Text style={{ color: colors.textMuted, textAlign: 'center' }}>
          Institution-verified records are read-only.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  summary: { alignItems: 'center', gap: Spacing.xs },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  gpa: { fontSize: 46, fontWeight: '900' },
  heading: { fontSize: FontSize.lg, fontWeight: '800' },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1 },
  grade: { alignItems: 'center' },
  actions: { flexDirection: 'row', gap: Spacing.sm },
});
