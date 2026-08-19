import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchCourseExam, fetchMyExamStates, upsertStudentExamState } from '@/services/course-work';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import type { StudentExamState } from '@/types/academic';

const STATUSES: StudentExamState['status'][] = ['upcoming', 'studying', 'completed'];
export default function OfficialExamDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { user } = useAuth(); const { colors } = useTheme(); const queryClient = useQueryClient();
  const [status, setStatus] = useState<StudentExamState['status']>('upcoming'); const [notes, setNotes] = useState('');
  const exam = useQuery({ queryKey: ['course-exam', id], queryFn: () => fetchCourseExam(id!), enabled: Boolean(id) });
  const states = useQuery({ queryKey: ['exam-states', user?.id], queryFn: () => fetchMyExamStates(user!.id), enabled: Boolean(user) });
  useEffect(() => { const state = states.data?.find((row) => row.exam_id === id); if (state) { setStatus(state.status); setNotes(state.personal_notes ?? ''); } }, [states.data, id]);
  const save = useMutation({
    mutationFn: () => upsertStudentExamState({ examId: id!, status, personalNotes: notes.trim() || null }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exam-states'] }); Alert.alert('Saved', 'Exam progress updated.'); },
    onError: (error) => Alert.alert('Could not save', error instanceof Error ? error.message : 'Try again.'),
  });
  if (exam.isLoading || states.isLoading) return <LoadingScreen />; if (!exam.data) return null;
  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
    <Card style={styles.card}><Text style={[styles.badge, { color: colors.success }]}>OFFICIAL · VERIFIED</Text>
      <Text style={[styles.title, { color: colors.text }]}>{exam.data.title}</Text>
      <Text style={{ color: colors.text }}>{new Date(exam.data.exam_at).toLocaleString()}</Text>
      {exam.data.location ? <Text style={{ color: colors.textSecondary }}>{exam.data.location}</Text> : null}
      {exam.data.topics ? <Text style={{ color: colors.textSecondary }}>Topics: {exam.data.topics}</Text> : null}
      {exam.data.notes ? <Text style={{ color: colors.textSecondary }}>{exam.data.notes}</Text> : null}
    </Card>
    <Text style={{ color: colors.text, fontWeight: '700' }}>Your status</Text><View style={styles.chips}>{STATUSES.map((value) =>
      <Pressable key={value} onPress={() => setStatus(value)} style={[styles.chip, { backgroundColor: status === value ? colors.primary : colors.surfaceSecondary, borderColor: colors.border }]}>
        <Text style={{ color: status === value ? colors.white : colors.text, textTransform: 'capitalize' }}>{value}</Text>
      </Pressable>)}</View>
    <Input label="Personal notes" value={notes} onChangeText={setNotes} multiline />
    <Button title="Save progress" onPress={() => save.mutate()} loading={save.isPending} />
  </ScrollView>;
}
const styles = StyleSheet.create({ content: { padding: Spacing.lg, gap: Spacing.md }, card: { gap: Spacing.sm }, title: { fontSize: FontSize.xl, fontWeight: '800' },
  badge: { fontSize: FontSize.xs, fontWeight: '800' }, chips: { flexDirection: 'row', gap: Spacing.sm }, chip: { borderWidth: 1, borderRadius: Radius.full, padding: Spacing.sm } });
