import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { fetchDirectoryProfiles } from '@/services/directory';
import { fetchPendingAffiliations } from '@/services/hierarchy';
import { reviewAcademicAffiliation } from '@/services/roles';
import { FontSize, Spacing } from '@/constants/theme';

export default function AffiliationReviewScreen() {
  const { institutionId } = useLocalSearchParams<{ institutionId: string }>();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const affiliations = useQuery({
    queryKey: ['pending-affiliations', institutionId],
    queryFn: () => fetchPendingAffiliations(institutionId),
    enabled: Boolean(institutionId),
  });
  const profiles = useQuery({
    queryKey: ['pending-affiliation-profiles', affiliations.data?.map((item) => item.user_id)],
    queryFn: () => fetchDirectoryProfiles(affiliations.data!.map((item) => item.user_id)),
    enabled: Boolean(affiliations.data?.length),
  });

  const review = (
    affiliationId: string,
    decision: 'verified' | 'rejected'
  ) => {
    Alert.alert(
      decision === 'verified' ? 'Verify affiliation?' : 'Reject affiliation?',
      'This decision changes the user’s server-issued academic access.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: decision === 'verified' ? 'Verify' : 'Reject',
          style: decision === 'rejected' ? 'destructive' : 'default',
          onPress: async () => {
            try {
              await reviewAcademicAffiliation({ affiliationId, decision });
              await queryClient.invalidateQueries({
                queryKey: ['pending-affiliations', institutionId],
              });
            } catch (error) {
              Alert.alert('Review failed', error instanceof Error ? error.message : 'Try again.');
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text }]}>Affiliation reviews</Text>
      <Text style={{ color: colors.textSecondary }}>
        Verification grants only the role matching the requested affiliation type.
      </Text>
      {affiliations.data?.map((affiliation) => {
        const profile = profiles.data?.find((item) => item.id === affiliation.user_id);
        return (
          <Card key={affiliation.id} style={styles.card}>
            <Text style={[styles.name, { color: colors.text }]}>
              {profile?.display_name ?? profile?.username ?? 'Studly member'}
            </Text>
            <Text style={{ color: colors.textSecondary, textTransform: 'capitalize' }}>
              {affiliation.affiliation_type}
              {affiliation.institution_identifier
                ? ` · ${affiliation.institution_identifier}`
                : ''}
            </Text>
            <View style={styles.actions}>
              <Button
                title="Verify"
                style={styles.action}
                onPress={() => review(affiliation.id, 'verified')}
              />
              <Button
                title="Reject"
                variant="danger"
                style={styles.action}
                onPress={() => review(affiliation.id, 'rejected')}
              />
            </View>
          </Card>
        );
      })}
      {!affiliations.isLoading && !affiliations.data?.length ? (
        <Card style={styles.empty}>
          <Text style={{ color: colors.textSecondary }}>No pending affiliation requests.</Text>
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  card: { gap: Spacing.md },
  name: { fontSize: FontSize.lg, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  action: { flex: 1 },
  empty: { alignItems: 'center', paddingVertical: Spacing.lg },
});
