import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { createGoal } from '@/services/academic';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Spacing } from '@/constants/theme';

export default function CreateGoalScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [unit, setUnit] = useState('hours');

  const mutation = useMutation({
    mutationFn: () =>
      createGoal(user!.id, {
        title: title.trim(),
        target_value: parseFloat(target) || null,
        current_value: 0,
        unit: unit.trim() || null,
        deadline: null,
        course_offering_id: null,
      }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['goals'] }); router.back(); },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content}>
        <Input label="Goal" value={title} onChangeText={setTitle} placeholder="Study 20 hours this week" />
        <Input label="Target" value={target} onChangeText={setTarget} placeholder="20" keyboardType="numeric" />
        <Input label="Unit" value={unit} onChangeText={setUnit} placeholder="hours" />
        <Button title="Create Goal" onPress={() => mutation.mutate()} loading={mutation.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 }, content: { padding: Spacing.lg, gap: Spacing.md } });
