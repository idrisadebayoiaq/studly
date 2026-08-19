import { ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { fetchResultSet, updateStudentResultSet } from '@/services/results';
import { ResultSetForm } from '@/components/results/ResultSetForm';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';
import { isStudentEditable } from '@/types/results';

export default function EditResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const message = useActionMessage();
  const queryClient = useQueryClient();
  const result = useQuery({
    queryKey: ['result', id],
    queryFn: () => fetchResultSet(id, user?.id),
    enabled: Boolean(id),
  });
  if (result.isLoading) return <LoadingScreen />;
  if (!result.data || !isStudentEditable(result.data)) {
    return <Text style={{ color: colors.error, padding: Spacing.md }}>Only student-entered results can be edited.</Text>;
  }
  const data = result.data;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>Edit student-entered result</Text>
      <ResultSetForm
        initial={{
          institution_id: data.institution_id,
          programme_id: data.programme_id,
          level_id: data.level_id,
          academic_session_id: data.academic_session_id,
          semester_id: data.semester_id,
          grading_scale_id: data.grading_scale_id,
          title: data.title,
          items: data.items.map((item) => ({
            course_offering_id: item.course_offering_id,
            course_code: item.course_code,
            course_title: item.course_title,
            credit_units: item.credit_units,
            score: item.score,
          })),
        }}
        submitTitle="Update result"
        onSubmit={async (input) => {
          try {
            await updateStudentResultSet(id, input);
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ['result', id] }),
              queryClient.invalidateQueries({ queryKey: ['results'] }),
            ]);
            message.success('Result updated');
            router.replace(`/results/${id}`);
          } catch (error) {
            message.error('Could not update result', error instanceof Error ? error.message : 'Try again.');
          }
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
});
