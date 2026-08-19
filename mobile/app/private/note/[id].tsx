import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchPrivateItem, updatePrivateItem, deletePrivateItem } from '@/services/private';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { Spacing } from '@/constants/theme';

export default function PrivateNoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const { data: item, isLoading } = useQuery({
    queryKey: ['private-item', id],
    queryFn: () => fetchPrivateItem(id!),
    enabled: !!id,
  });

  useEffect(() => {
    if (item) {
      setTitle(item.title);
      setContent(item.content ?? '');
    }
  }, [item]);

  const saveMutation = useMutation({
    mutationFn: () => updatePrivateItem(id!, { title, content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-items'] });
      Alert.alert('Saved');
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deletePrivateItem(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-items'] });
      router.back();
    },
  });

  if (isLoading) return <LoadingScreen />;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content}>
        <Input label="Title" value={title} onChangeText={setTitle} />
        <Input label="Content" value={content} onChangeText={setContent} multiline numberOfLines={12} style={{ minHeight: 200, textAlignVertical: 'top' }} />
        <Button title="Save" onPress={() => saveMutation.mutate()} loading={saveMutation.isPending} />
        <Button title="Delete" variant="danger" onPress={() => deleteMutation.mutate()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ content: { padding: Spacing.lg, gap: Spacing.md } });
