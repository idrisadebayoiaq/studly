import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { createExam } from '@/services/academic';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { OfferingPicker } from '@/components/academic/OfferingPicker';
import { Spacing } from '@/constants/theme';

export default function CreateExamScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [examDate, setExamDate] = useState('');
  const [reminderAt, setReminderAt] = useState('');
  const [location, setLocation] = useState('');
  const [topics, setTopics] = useState('');
  const [notes, setNotes] = useState('');
  const [offeringId, setOfferingId] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      createExam(user!.id, {
        title: title.trim(),
        exam_date: new Date(examDate).toISOString(),
        location: location.trim() || null,
        topics: topics.trim() || null,
        notes: notes.trim() || null,
        reminder_at: reminderAt ? new Date(reminderAt).toISOString() : null,
        course_id: null,
        course_offering_id: offeringId,
        linked_exam_id: null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exams'] });
      Alert.alert('Created', 'Exam scheduled. Reminder set if provided.');
      router.back();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content}>
        <Input label="Exam title" value={title} onChangeText={setTitle} placeholder="CSC201 Final" />
        <Input label="Date & time" value={examDate} onChangeText={setExamDate} placeholder="2026-12-15T09:00" />
        <Input label="Location" value={location} onChangeText={setLocation} placeholder="Hall A" />
        <Input label="Topics" value={topics} onChangeText={setTopics} multiline placeholder="Optional topics" />
        <Input label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Optional notes" />
        <Input label="Reminder" value={reminderAt} onChangeText={setReminderAt} placeholder="2026-12-14T09:00" hint="Push notification before exam" />
        <OfferingPicker value={offeringId} onChange={setOfferingId} />
        <Button title="Schedule Exam" onPress={() => mutation.mutate()} loading={mutation.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 }, content: { padding: Spacing.lg, gap: Spacing.md } });
