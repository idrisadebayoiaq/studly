import { useEffect, useState } from 'react'; import { Alert, ScrollView, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router'; import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext'; import { deleteRevisionPlan, fetchRevisionPlan, updateRevisionPlan } from '@/services/course-work';
import { OfferingPicker } from '@/components/academic/OfferingPicker'; import { Button } from '@/components/ui/Button'; import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/ui/LoadingScreen'; import { Spacing } from '@/constants/theme'; import type { RevisionPlan } from '@/types/academic';
export default function RevisionPlanDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { colors } = useTheme(); const router = useRouter(); const qc = useQueryClient();
  const [title, setTitle] = useState(''); const [target, setTarget] = useState(''); const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<RevisionPlan['status']>('active'); const [offeringId, setOfferingId] = useState<string | null>(null);
  const plan = useQuery({ queryKey: ['revision-plan', id], queryFn: () => fetchRevisionPlan(id!), enabled: Boolean(id) });
  useEffect(() => { if (!plan.data) return; setTitle(plan.data.title); setTarget(plan.data.target_exam_at ?? ''); setNotes(plan.data.plan_notes ?? '');
    setStatus(plan.data.status); setOfferingId(plan.data.course_offering_id); }, [plan.data]);
  const save = useMutation({ mutationFn: () => updateRevisionPlan(id!, { title: title.trim(), target_exam_at: target ? new Date(target).toISOString() : null,
    plan_notes: notes.trim() || null, status, course_offering_id: offeringId }), onSuccess: () => qc.invalidateQueries({ queryKey: ['revision-plans'] }) });
  const remove = useMutation({ mutationFn: () => deleteRevisionPlan(id!), onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['revision-plans'] }); router.replace('/revision'); } });
  if (plan.isLoading) return <LoadingScreen />;
  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
    <Input label="Title" value={title} onChangeText={setTitle} /><Input label="Target exam" value={target} onChangeText={setTarget} />
    <Input label="Plan notes" value={notes} onChangeText={setNotes} multiline /><Input label="Status" value={status} onChangeText={(v) => setStatus(v as RevisionPlan['status'])} hint="active | completed | archived" />
    <OfferingPicker value={offeringId} onChange={setOfferingId} /><Button title="Save" onPress={() => save.mutate()} loading={save.isPending} />
    <Button title="Delete plan" variant="secondary" onPress={() => Alert.alert('Delete plan?', 'This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => remove.mutate() }])} />
  </ScrollView>;
}
const styles = StyleSheet.create({ content: { padding: Spacing.lg, gap: Spacing.md } });
