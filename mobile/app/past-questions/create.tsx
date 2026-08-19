import { useState } from 'react'; import { Alert, ScrollView, StyleSheet } from 'react-native'; import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query'; import { useAuth } from '@/contexts/AuthContext'; import { useTheme } from '@/contexts/ThemeContext';
import { createPastQuestion } from '@/services/course-work'; import { OfferingPicker } from '@/components/academic/OfferingPicker';
import { Button } from '@/components/ui/Button'; import { Input } from '@/components/ui/Input'; import { Spacing } from '@/constants/theme';
export default function CreatePastQuestionScreen() {
  const { user } = useAuth(); const { colors } = useTheme(); const router = useRouter(); const qc = useQueryClient();
  const [title, setTitle] = useState(''); const [year, setYear] = useState(''); const [question, setQuestion] = useState(''); const [notes, setNotes] = useState('');
  const [offeringId, setOfferingId] = useState<string | null>(null);
  const create = useMutation({ mutationFn: () => createPastQuestion(user!.id, { title: title.trim(), exam_year: year ? Number(year) : null, question_text: question.trim() || null,
    notes: notes.trim() || null, course_offering_id: offeringId, media_asset_id: null }), onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['past-questions'] }); router.back(); },
    onError: (error) => Alert.alert('Could not create', error instanceof Error ? error.message : 'Try again.') });
  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
    <Input label="Title" value={title} onChangeText={setTitle} /><Input label="Exam year" value={year} onChangeText={setYear} keyboardType="number-pad" />
    <Input label="Question" value={question} onChangeText={setQuestion} multiline /><Input label="Notes" value={notes} onChangeText={setNotes} multiline />
    <OfferingPicker value={offeringId} onChange={setOfferingId} /><Button title="Save question" onPress={() => create.mutate()} loading={create.isPending} />
  </ScrollView>;
}
const styles = StyleSheet.create({ content: { padding: Spacing.lg, gap: Spacing.md } });
