import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { deleteTask, fetchTask, updateTask } from '@/services/academic';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { OfferingPicker } from '@/components/academic/OfferingPicker';
import { Spacing } from '@/constants/theme';
import type { TaskPriority, TaskStatus } from '@/types/academic';

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [reminderAt, setReminderAt] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [offeringId, setOfferingId] = useState<string | null>(null);
  const task = useQuery({ queryKey: ['task', id], queryFn: () => fetchTask(id!), enabled: Boolean(id) });

  useEffect(() => {
    if (!task.data) return;
    setTitle(task.data.title);
    setDescription(task.data.description ?? '');
    setDueDate(task.data.due_date ?? '');
    setReminderAt(task.data.reminder_at ?? '');
    setPriority(task.data.priority);
    setStatus(task.data.status);
    setOfferingId(task.data.course_offering_id);
  }, [task.data]);

  const save = useMutation({
    mutationFn: () => updateTask(id!, user!.id, {
      title: title.trim(), description: description.trim() || null,
      due_date: dueDate ? new Date(dueDate).toISOString() : null,
      reminder_at: reminderAt ? new Date(reminderAt).toISOString() : null,
      priority, status, course_id: null, course_offering_id: offeringId,
      linked_assignment_id: task.data?.linked_assignment_id ?? null,
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      await queryClient.invalidateQueries({ queryKey: ['task', id] });
      Alert.alert('Saved', 'Task updated.');
    },
    onError: (error) => Alert.alert('Could not save', error instanceof Error ? error.message : 'Try again.'),
  });
  const remove = useMutation({
    mutationFn: () => deleteTask(id!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      router.replace('/tasks');
    },
    onError: (error) => Alert.alert('Could not delete', error instanceof Error ? error.message : 'Try again.'),
  });

  if (task.isLoading) return <LoadingScreen />;
  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Input label="Title" value={title} onChangeText={setTitle} />
        <Input label="Description" value={description} onChangeText={setDescription} multiline />
        <Input label="Due date" value={dueDate} onChangeText={setDueDate} placeholder="2026-08-15T23:59" />
        <Input label="Reminder" value={reminderAt} onChangeText={setReminderAt} placeholder="2026-08-15T09:00" />
        <Input label="Priority" value={priority} onChangeText={(value) => setPriority(value as TaskPriority)} hint="low | medium | high | urgent" />
        <Input label="Status" value={status} onChangeText={(value) => setStatus(value as TaskStatus)} hint="todo | in_progress | completed" />
        <OfferingPicker value={offeringId} onChange={setOfferingId} />
        <Button title="Save" onPress={() => save.mutate()} loading={save.isPending} />
        <Button title="Delete task" variant="secondary" loading={remove.isPending} onPress={() => Alert.alert('Delete task?', 'This cannot be undone.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => remove.mutate() },
        ])} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 }, content: { padding: Spacing.lg, gap: Spacing.md } });
