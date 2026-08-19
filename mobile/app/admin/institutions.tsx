import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { useAdmin } from '@/hooks/useAdmin';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  fetchPendingInstitutionRequests,
  reviewInstitutionRequest,
  type InstitutionRequest,
} from '@/services/hierarchy';
import { FontSize, Spacing } from '@/constants/theme';

export default function InstitutionReviewScreen() {
  const { colors } = useTheme();
  const { isSuperAdmin } = useAdmin();
  const queryClient = useQueryClient();
  const requests = useQuery({
    queryKey: ['pending-institution-requests'],
    queryFn: fetchPendingInstitutionRequests,
    enabled: isSuperAdmin,
  });

  const decide = (
    request: InstitutionRequest,
    decision: 'approved' | 'rejected',
    grantRequesterAdmin = false
  ) => {
    const action = grantRequesterAdmin ? 'approve and make institution admin' : decision;
    Alert.alert('Confirm review', `${action} ${request.proposed_name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        style: decision === 'rejected' ? 'destructive' : 'default',
        onPress: async () => {
          try {
            await reviewInstitutionRequest({
              requestId: request.id,
              decision,
              grantRequesterAdmin,
            });
            await queryClient.invalidateQueries({ queryKey: ['pending-institution-requests'] });
          } catch (error) {
            Alert.alert('Review failed', error instanceof Error ? error.message : 'Try again.');
          }
        },
      },
    ]);
  };

  if (!isSuperAdmin) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>Only Studly super administrators can review institutions.</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text }]}>Institution requests</Text>
      <Text style={{ color: colors.textSecondary }}>
        Approval creates a verified institution. Administrator access is optional and separately audited.
      </Text>
      {requests.data?.map((request) => (
        <Card key={request.id} style={styles.card}>
          <Text style={[styles.name, { color: colors.text }]}>{request.proposed_name}</Text>
          <Text style={{ color: colors.textSecondary }}>
            {[request.city, request.country_code, request.domain].filter(Boolean).join(' · ')}
          </Text>
          <View style={styles.actions}>
            <Button
              title="Approve"
              style={styles.action}
              onPress={() => decide(request, 'approved')}
            />
            <Button
              title="Approve + admin"
              variant="secondary"
              style={styles.action}
              onPress={() => decide(request, 'approved', true)}
            />
          </View>
          <Button
            title="Reject"
            variant="danger"
            onPress={() => decide(request, 'rejected')}
          />
        </Card>
      ))}
      {!requests.isLoading && !requests.data?.length ? (
        <Card style={styles.center}>
          <Text style={{ color: colors.textSecondary }}>No pending institution requests.</Text>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.lg },
});
