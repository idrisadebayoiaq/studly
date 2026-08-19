import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { deleteExam, fetchExam, updateExam } from '@/services/academic';
import { OfferingPicker } from '@/components/academic/OfferingPicker';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';

export default function PersonalExamDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth(); const { colors } = useTheme(); const router = useRouter(); const queryClient = useQueryClient();
  const [title, setTitle] = useState(''); const [date, setDate] = useState(''); const [location, setLocation] = useState('');
  const [topics, setTopics] = useState(''); const [notes, setNotes] = useState(''); const [reminder, setReminder] = useState('');
  const [offeringId, setOfferingId] = useState<string | null>(null);
  const exam = useQuery({ queryKey: ['exam', id], queryFn: () => fetchExam(id!), enabled: Boolean(id) });
  useEffect(() => { if (!exam.data) return; setTitle(exam.data.title); setDate(exam.data.exam_date); setLocation(exam.data.location ?? '');
    setTopics(exam.data.topics ?? ''); setNotes(exam.data.notes ?? ''); setReminder(exam.data.reminder_at ?? ''); setOfferingId(exam.data.course_offering_id); }, [exam.data]);
  const save = useMutation({
    mutationFn: () => updateExam(id!, user!.id, { title: title.trim(), exam_date: new Date(date).toISOString(), location: location.trim() || null,
      topics: topics.trim() || null, notes: notes.trim() || null, reminder_at: reminder ? new Date(reminder).toISOString() : null,
      course_id: null, course_offering_id: offeringId, linked_exam_id: exam.data?.linked_exam_id ?? null }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exams'] }); Alert.alert('Saved', 'Exam updated.'); },
    onError: (error) => Alert.alert('Could not save', error instanceof Error ? error.message : 'Try again.'),
  });
  const remove = useMutation({ mutationFn: () => deleteExam(id!), onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exams'] }); router.replace('/exams'); } });
  if (exam.isLoading) return <LoadingScreen />;
  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
    <Text style={[styles.badge, { color: colors.warning }]}>PERSONAL · UNVERIFIED</Text>
    <Input label="Title" value={title} onChangeText={setTitle} />
    <Input label="Date & time" value={date} onChangeText={setDate} />
    <Input label="Location" value={location} onChangeText={setLocation} />
    <Input label="Topics" value={topics} onChangeText={setTopics} multiline />
    <Input label="Notes" value={notes} onChangeText={setNotes} multiline />
    <Input label="Reminder" value={reminder} onChangeText={setReminder} />
    <OfferingPicker value={offeringId} onChange={setOfferingId} />
    <Button title="Save" onPress={() => save.mutate()} loading={save.isPending} />
    <Button title="Delete exam" variant="secondary" loading={remove.isPending} onPress={() => Alert.alert('Delete exam?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => remove.mutate() },
    ])} />
  </ScrollView>;
}
const styles = StyleSheet.create({ content: { padding: Spacing.lg, gap: Spacing.md }, badge: { fontSize: FontSize.xs, fontWeight: '800' } });
