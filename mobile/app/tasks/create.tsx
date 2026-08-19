import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { createTask } from '@/services/academic';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { OfferingPicker } from '@/components/academic/OfferingPicker';
import { Spacing } from '@/constants/theme';
import type { TaskPriority } from '@/types/academic';

export default function CreateTaskScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [reminderAt, setReminderAt] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [offeringId, setOfferingId] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      createTask(user!.id, {
        title: title.trim(),
        description: description.trim() || null,
        due_date: dueDate ? new Date(dueDate).toISOString() : null,
        reminder_at: reminderAt ? new Date(reminderAt).toISOString() : null,
        priority,
        status: 'todo',
        course_id: null,
        course_offering_id: offeringId,
        linked_assignment_id: null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-today'] });
      Alert.alert('Created', 'Task created. Reminder scheduled if set.');
      router.back();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Input label="Title" value={title} onChangeText={setTitle} placeholder="Submit CSC assignment" />
        <Input label="Description" value={description} onChangeText={setDescription} multiline placeholder="Optional details" />
        <Input label="Due date" value={dueDate} onChangeText={setDueDate} placeholder="2026-08-15T23:59" hint="ISO format or type date/time" />
        <Input label="Reminder" value={reminderAt} onChangeText={setReminderAt} placeholder="2026-08-15T09:00" hint="Push + local notification at this time" />
        <Input label="Priority" value={priority} onChangeText={(v) => setPriority(v as TaskPriority)} placeholder="low | medium | high | urgent" />
        <OfferingPicker value={offeringId} onChange={setOfferingId} />
        <Button title="Create Task" onPress={() => mutation.mutate()} loading={mutation.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md },
});
