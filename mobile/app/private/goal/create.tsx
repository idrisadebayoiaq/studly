import { useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { createPrivateGoal } from '@/services/private';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Spacing } from '@/constants/theme';

export default function CreatePrivateGoalScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');

  const mutation = useMutation({
    mutationFn: () => createPrivateGoal(user!.id, title, { target, deadline, notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-items'] });
      router.back();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Input label="Goal" value={title} onChangeText={setTitle} placeholder="What do you want to achieve?" />
      <Input label="Target" value={target} onChangeText={setTarget} placeholder="e.g. Read 20 books" />
      <Input label="Deadline" value={deadline} onChangeText={setDeadline} placeholder="YYYY-MM-DD" />
      <Input label="Notes" value={notes} onChangeText={setNotes} multiline numberOfLines={4} />
      <Button title="Save Goal" onPress={() => mutation.mutate()} loading={mutation.isPending} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({ content: { padding: Spacing.lg, gap: Spacing.md } });
