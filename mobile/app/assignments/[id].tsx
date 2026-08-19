import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchCourseAssignment, fetchMyAssignmentStates, upsertStudentAssignmentState } from '@/services/course-work';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import type { StudentAssignmentState } from '@/types/academic';

const STATUSES: StudentAssignmentState['status'][] = ['todo', 'in_progress', 'completed', 'submitted'];
export default function AssignmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<StudentAssignmentState['status']>('todo');
  const [notes, setNotes] = useState('');
  const assignment = useQuery({ queryKey: ['course-assignment', id], queryFn: () => fetchCourseAssignment(id!), enabled: Boolean(id) });
  const states = useQuery({ queryKey: ['assignment-states', user?.id], queryFn: () => fetchMyAssignmentStates(user!.id), enabled: Boolean(user) });
  useEffect(() => {
    const state = states.data?.find((row) => row.assignment_id === id);
    if (state) { setStatus(state.status); setNotes(state.personal_notes ?? ''); }
  }, [states.data, id]);
  const save = useMutation({
    mutationFn: () => upsertStudentAssignmentState({ assignmentId: id!, status, personalNotes: notes.trim() || null }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['assignment-states'] }); Alert.alert('Saved', 'Your assignment progress was updated.'); },
    onError: (error) => Alert.alert('Could not save', error instanceof Error ? error.message : 'Try again.'),
  });
  if (assignment.isLoading || states.isLoading) return <LoadingScreen />;
  if (!assignment.data) return null;
  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
    <Card style={styles.card}>
      <Text style={[styles.badge, { color: colors.success }]}>OFFICIAL · VERIFIED</Text>
      <Text style={[styles.title, { color: colors.text }]}>{assignment.data.title}</Text>
      <Text style={{ color: colors.textSecondary }}>{assignment.data.description || 'No description.'}</Text>
      <Text style={{ color: colors.text }}>{assignment.data.due_at ? `Due ${new Date(assignment.data.due_at).toLocaleString()}` : 'No due date'}</Text>
    </Card>
    <Text style={[styles.label, { color: colors.text }]}>Your status</Text>
    <View style={styles.chips}>{STATUSES.map((value) => <Pressable key={value} onPress={() => setStatus(value)} style={[styles.chip, { backgroundColor: status === value ? colors.primary : colors.surfaceSecondary, borderColor: colors.border }]}>
      <Text style={{ color: status === value ? colors.white : colors.text, textTransform: 'capitalize' }}>{value.replace('_', ' ')}</Text>
    </Pressable>)}</View>
    <Input label="Personal notes" value={notes} onChangeText={setNotes} multiline />
    <Button title="Save progress" onPress={() => save.mutate()} loading={save.isPending} />
  </ScrollView>;
}
const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.md }, card: { gap: Spacing.sm },
  title: { fontSize: FontSize.xl, fontWeight: '800' }, badge: { fontSize: FontSize.xs, fontWeight: '800' },
  label: { fontWeight: '700' }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { borderWidth: 1, borderRadius: Radius.full, padding: Spacing.sm },
});
