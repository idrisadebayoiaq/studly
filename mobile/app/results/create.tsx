import { ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { useRoles } from '@/contexts/RoleContext';
import { createStudentResultSet } from '@/services/results';
import { ResultSetForm } from '@/components/results/ResultSetForm';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

export default function CreateResultScreen() {
  const { colors } = useTheme();
  const { affiliations } = useRoles();
  const message = useActionMessage();
  const router = useRouter();
  const queryClient = useQueryClient();
  const hasVerifiedStudentAffiliation = affiliations.some(
    (item) => item.status === 'verified' && item.affiliation_type === 'student'
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>Add semester result</Text>
      <Card style={styles.notice}>
        <Text style={{ color: colors.text, fontWeight: '800' }}>Student-entered record</Text>
        <Text style={{ color: colors.textSecondary }}>
          This result remains visibly unverified. Only an authorized institution can publish an official result.
        </Text>
      </Card>
      {!hasVerifiedStudentAffiliation ? (
        <Card>
          <Text style={{ color: colors.error }}>
            A verified student affiliation is required before adding results.
          </Text>
        </Card>
      ) : (
        <ResultSetForm
          onSubmit={async (input) => {
            try {
              const result = await createStudentResultSet(input);
              await queryClient.invalidateQueries({ queryKey: ['results'] });
              message.success('Result saved', 'Marked student entered and unverified.');
              router.replace(`/results/${result.id}`);
            } catch (error) {
              message.error('Could not save result', error instanceof Error ? error.message : 'Try again.');
            }
          }}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xxl, fontWeight: '800' },
  notice: { gap: Spacing.xs },
});
