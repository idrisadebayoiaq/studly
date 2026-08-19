import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { fetchInstitutionGradingScales, publishVerifiedResultSet } from '@/services/results';
import { ResultSetForm } from '@/components/results/ResultSetForm';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { FontSize, Spacing } from '@/constants/theme';

export default function ResultAdministrationScreen() {
  const { institutionId } = useLocalSearchParams<{ institutionId: string }>();
  const { colors } = useTheme();
  const message = useActionMessage();
  const [targetUserId, setTargetUserId] = useState('');
  const scales = useQuery({
    queryKey: ['institution-grading-scales', institutionId],
    queryFn: () => fetchInstitutionGradingScales(institutionId),
    enabled: Boolean(institutionId),
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>Results administration</Text>
      <Card style={styles.notice}>
        <Text style={{ color: colors.text, fontWeight: '800' }}>Official publishing</Text>
        <Text style={{ color: colors.textSecondary }}>
          Publishing uses your scoped admin role. Official source and verification are assigned only by the server.
        </Text>
      </Card>

      <Text style={[styles.heading, { color: colors.text }]}>Institution grading scales</Text>
      {(scales.data ?? []).map((scale) => (
        <Card key={scale.id} style={styles.scale}>
          <Text style={{ color: colors.text, fontWeight: '800' }}>{scale.name}</Text>
          <Text style={{ color: colors.textSecondary }}>
            Maximum {Number(scale.max_grade_points).toFixed(2)} · {scale.bands.length} grade bands ·{' '}
            {scale.status === 'active' ? 'Active' : 'Archived'}
          </Text>
        </Card>
      ))}
      {!scales.data?.length ? (
        <Text style={{ color: colors.textMuted }}>
          No institution grading scale is configured. System scales remain available for publishing.
        </Text>
      ) : null}

      <Text style={[styles.heading, { color: colors.text }]}>Publish verified result</Text>
      <Input
        label="Target student user UUID"
        value={targetUserId}
        onChangeText={setTargetUserId}
        autoCapitalize="none"
        autoCorrect={false}
        hint="Use the authenticated profile UUID supplied by your institution directory."
      />
      <ResultSetForm
        institutionId={institutionId}
        submitTitle="Publish verified result"
        onSubmit={async (input) => {
          if (!targetUserId.trim()) {
            message.error('Target student required', 'Enter the student user UUID.');
            return;
          }
          try {
            await publishVerifiedResultSet({ ...input, user_id: targetUserId.trim() });
            message.success('Verified result published', 'The official status was assigned by the server.');
          } catch (error) {
            message.error('Could not publish result', error instanceof Error ? error.message : 'Try again.');
          }
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xxl, fontWeight: '800' },
  heading: { fontSize: FontSize.lg, fontWeight: '800' },
  notice: { gap: Spacing.xs },
  scale: { gap: Spacing.xs },
});
