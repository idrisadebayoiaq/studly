import { useEffect, useState } from 'react'; import { Alert, ScrollView, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router'; import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext'; import { deletePastQuestion, fetchPastQuestion, updatePastQuestion } from '@/services/course-work';
import { OfferingPicker } from '@/components/academic/OfferingPicker'; import { Button } from '@/components/ui/Button'; import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/ui/LoadingScreen'; import { Spacing } from '@/constants/theme';
export default function PastQuestionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { colors } = useTheme(); const router = useRouter(); const qc = useQueryClient();
  const [title, setTitle] = useState(''); const [year, setYear] = useState(''); const [question, setQuestion] = useState(''); const [notes, setNotes] = useState('');
  const [offeringId, setOfferingId] = useState<string | null>(null);
  const item = useQuery({ queryKey: ['past-question', id], queryFn: () => fetchPastQuestion(id!), enabled: Boolean(id) });
  useEffect(() => { if (!item.data) return; setTitle(item.data.title); setYear(item.data.exam_year?.toString() ?? ''); setQuestion(item.data.question_text ?? '');
    setNotes(item.data.notes ?? ''); setOfferingId(item.data.course_offering_id); }, [item.data]);
  const save = useMutation({ mutationFn: () => updatePastQuestion(id!, { title: title.trim(), exam_year: year ? Number(year) : null, question_text: question.trim() || null,
    notes: notes.trim() || null, course_offering_id: offeringId, media_asset_id: item.data?.media_asset_id ?? null }), onSuccess: () => qc.invalidateQueries({ queryKey: ['past-questions'] }) });
  const remove = useMutation({ mutationFn: () => deletePastQuestion(id!), onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['past-questions'] }); router.replace('/past-questions'); } });
  if (item.isLoading) return <LoadingScreen />;
  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
    <Input label="Title" value={title} onChangeText={setTitle} /><Input label="Exam year" value={year} onChangeText={setYear} keyboardType="number-pad" />
    <Input label="Question" value={question} onChangeText={setQuestion} multiline /><Input label="Notes" value={notes} onChangeText={setNotes} multiline />
    <OfferingPicker value={offeringId} onChange={setOfferingId} /><Button title="Save" onPress={() => save.mutate()} loading={save.isPending} />
    <Button title="Delete question" variant="secondary" onPress={() => Alert.alert('Delete question?', 'This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => remove.mutate() }])} />
  </ScrollView>;
}
const styles = StyleSheet.create({ content: { padding: Spacing.lg, gap: Spacing.md } });
