import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchMyAssignmentStates, fetchMyCourseAssignments } from '@/services/course-work';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

export default function AssignmentsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const assignments = useQuery({ queryKey: ['course-assignments', user?.id], queryFn: () => fetchMyCourseAssignments(user!.id), enabled: Boolean(user) });
  const states = useQuery({ queryKey: ['assignment-states', user?.id], queryFn: () => fetchMyAssignmentStates(user!.id), enabled: Boolean(user) });
  if (assignments.isLoading || states.isLoading) return <LoadingScreen />;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={assignments.isRefetching || states.isRefetching} onRefresh={() => { assignments.refetch(); states.refetch(); }} tintColor={colors.primary} />}>
      <Text style={[styles.title, { color: colors.text }]}>Official assignments</Text>
      {(assignments.data ?? []).map((item) => {
        const state = states.data?.find((row) => row.assignment_id === item.id);
        const overdue = Boolean(item.due_at && new Date(item.due_at).getTime() < Date.now() && !['completed', 'submitted'].includes(state?.status ?? 'todo'));
        return <Pressable key={item.id} onPress={() => router.push(`/assignments/${item.id}`)}>
          <Card style={styles.card}>
            <View style={styles.row}><Text style={[styles.badge, { backgroundColor: colors.success, color: colors.white }]}>OFFICIAL</Text>
              {overdue ? <Text style={[styles.badge, { color: colors.error }]}>OVERDUE</Text> : null}</View>
            <Text style={[styles.itemTitle, { color: colors.text }]}>{item.title}</Text>
            <Text style={{ color: colors.textSecondary }}>{item.due_at ? `Due ${new Date(item.due_at).toLocaleString()}` : 'No due date'}</Text>
            <Text style={{ color: colors.primary, textTransform: 'capitalize' }}>{(state?.status ?? 'todo').replace('_', ' ')}</Text>
          </Card>
        </Pressable>;
      })}
      {!assignments.data?.length ? <Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: 60 }}>No published assignments.</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl, gap: Spacing.sm },
  title: { fontSize: FontSize.xl, fontWeight: '800', marginBottom: Spacing.sm },
  card: { gap: Spacing.sm }, row: { flexDirection: 'row', gap: Spacing.sm },
  badge: { fontSize: FontSize.xs, fontWeight: '800', paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.full },
  itemTitle: { fontSize: FontSize.md, fontWeight: '700' },
});
