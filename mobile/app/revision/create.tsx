import { useState } from 'react'; import { Alert, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router'; import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext'; import { useTheme } from '@/contexts/ThemeContext';
import { createRevisionPlan } from '@/services/course-work'; import { OfferingPicker } from '@/components/academic/OfferingPicker';
import { Button } from '@/components/ui/Button'; import { Input } from '@/components/ui/Input'; import { Spacing } from '@/constants/theme';
export default function CreateRevisionPlanScreen() {
  const { user } = useAuth(); const { colors } = useTheme(); const router = useRouter(); const qc = useQueryClient();
  const [title, setTitle] = useState(''); const [target, setTarget] = useState(''); const [notes, setNotes] = useState(''); const [offeringId, setOfferingId] = useState<string | null>(null);
  const create = useMutation({ mutationFn: () => createRevisionPlan(user!.id, { title: title.trim(), target_exam_at: target ? new Date(target).toISOString() : null,
    plan_notes: notes.trim() || null, status: 'active', course_offering_id: offeringId }), onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['revision-plans'] }); router.back(); },
    onError: (error) => Alert.alert('Could not create', error instanceof Error ? error.message : 'Try again.') });
  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
    <Input label="Title" value={title} onChangeText={setTitle} /><Input label="Target exam" value={target} onChangeText={setTarget} placeholder="2026-12-15T09:00" />
    <Input label="Plan notes" value={notes} onChangeText={setNotes} multiline /><OfferingPicker value={offeringId} onChange={setOfferingId} />
    <Button title="Create plan" onPress={() => create.mutate()} loading={create.isPending} />
  </ScrollView>;
}
const styles = StyleSheet.create({ content: { padding: Spacing.lg, gap: Spacing.md } });
