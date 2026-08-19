import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext'; import { useTheme } from '@/contexts/ThemeContext';
import { createStudySession } from '@/services/academic'; import { fetchMyCourseEnrollments } from '@/services/course-platform';
import { loadStudyTimerSnapshot, reconcileStudyTimerSnapshot, saveStudyTimerSnapshot, subscribeAppState, type StudyTimerSnapshot } from '@/lib/study-timer';
import { Button } from '@/components/ui/Button'; import { Card } from '@/components/ui/Card'; import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

const PRESETS = [{ label: '25 min', seconds: 1500 }, { label: '45 min', seconds: 2700 }, { label: '60 min', seconds: 3600 }];
const fresh = (seconds = 1500, offeringId: string | null = null): StudyTimerSnapshot => ({
  running: false, remainingSeconds: seconds, elapsedSeconds: 0, presetSeconds: seconds,
  courseOfferingId: offeringId, startedAtMs: null, updatedAtMs: Date.now(),
});
const format = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

export default function StudyTimerScreen() {
  const { user } = useAuth(); const { colors } = useTheme(); const router = useRouter(); const qc = useQueryClient();
  const [snapshot, setSnapshot] = useState<StudyTimerSnapshot | null>(null); const autoSaving = useRef(false);
  const enrollments = useQuery({ queryKey: ['my-course-enrollments', user?.id], queryFn: () => fetchMyCourseEnrollments(user!.id), enabled: Boolean(user) });
  const saveSession = useMutation({
    mutationFn: ({ seconds, offeringId }: { seconds: number; offeringId: string | null }) => createStudySession(user!.id, seconds, null, offeringId),
    onSuccess: async () => { await Promise.all([qc.invalidateQueries({ queryKey: ['home-stats'] }), qc.invalidateQueries({ queryKey: ['study-sessions'] }), qc.invalidateQueries({ queryKey: ['progress'] })]); },
    onError: (error) => Alert.alert('Could not save', error instanceof Error ? error.message : 'Try again.'),
  });
  const persist = useCallback(async (next: StudyTimerSnapshot) => { setSnapshot(next); await saveStudyTimerSnapshot(next); }, []);
  const complete = useCallback(async (next: StudyTimerSnapshot, notify = false) => {
    if (!user || next.elapsedSeconds < 60 || autoSaving.current) { await persist(fresh(next.presetSeconds, next.courseOfferingId)); return; }
    autoSaving.current = true;
    try {
      await createStudySession(user.id, next.elapsedSeconds, null, next.courseOfferingId);
      await Promise.all([qc.invalidateQueries({ queryKey: ['home-stats'] }), qc.invalidateQueries({ queryKey: ['study-sessions'] }), qc.invalidateQueries({ queryKey: ['progress'] })]);
      await persist(fresh(next.presetSeconds, next.courseOfferingId));
      if (notify) Alert.alert('Session saved', 'Great work — your study time was logged.');
    } catch (error) { Alert.alert('Could not save', error instanceof Error ? error.message : 'Try again.'); }
    finally { autoSaving.current = false; }
  }, [persist, qc, user]);
  const reconcile = useCallback(async () => {
    const stored = await loadStudyTimerSnapshot(); const next = reconcileStudyTimerSnapshot(stored);
    if (stored.running && next.remainingSeconds === 0) await complete(next, true); else await persist(next);
  }, [complete, persist]);
  useEffect(() => { reconcile(); return subscribeAppState((state) => { if (state === 'active') reconcile(); }); }, [reconcile]);
  useEffect(() => {
    if (!snapshot?.running) return;
    const timer = setInterval(() => setSnapshot((current) => {
      if (!current?.running) return current;
      const next = reconcileStudyTimerSnapshot(current);
      saveStudyTimerSnapshot(next);
      if (next.remainingSeconds === 0) complete(next, true);
      return next;
    }), 1000);
    return () => clearInterval(timer);
  }, [snapshot?.running, complete]);
  if (!snapshot) return <LoadingScreen />;
  const offerings = (enrollments.data ?? []).filter((item) => item.status === 'enrolled' && item.course_offerings);
  const start = () => persist({ ...snapshot, running: true, startedAtMs: Date.now(), updatedAtMs: Date.now() });
  const pause = () => {
    const next = reconcileStudyTimerSnapshot(snapshot);
    persist({ ...next, running: false, startedAtMs: null });
  };
  const finish = () => { const next = reconcileStudyTimerSnapshot(snapshot); if (next.elapsedSeconds < 60) return Alert.alert('Too short', 'Study at least one minute before saving.'); complete({ ...next, running: false }, true); };
  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
    <Text style={[styles.title, { color: colors.text }]}>Study timer</Text><Text style={{ color: colors.textSecondary }}>Resilient focus timer — sessions recover after backgrounding.</Text>
    <Card style={styles.timer}><Text style={[styles.time, { color: colors.primary }]}>{format(snapshot.remainingSeconds)}</Text>
      <Text style={{ color: colors.textMuted }}>Logged: {format(snapshot.elapsedSeconds)}</Text></Card>
    <View style={styles.row}>{PRESETS.map((preset) => <Pressable key={preset.seconds} disabled={snapshot.running} onPress={() => persist(fresh(preset.seconds, snapshot.courseOfferingId))}
      style={[styles.chip, { backgroundColor: snapshot.presetSeconds === preset.seconds ? colors.primary : colors.surfaceSecondary, borderColor: colors.border }]}>
      <Text style={{ color: snapshot.presetSeconds === preset.seconds ? colors.white : colors.text }}>{preset.label}</Text></Pressable>)}</View>
    <Text style={[styles.label, { color: colors.text }]}>Course offering (optional)</Text><View style={styles.row}>
      <Choice label="None" selected={!snapshot.courseOfferingId} onPress={() => persist({ ...snapshot, courseOfferingId: null })} />
      {offerings.map((item) => <Choice key={item.course_offering_id} label={item.course_offerings!.academic_courses.code} selected={snapshot.courseOfferingId === item.course_offering_id}
        onPress={() => persist({ ...snapshot, courseOfferingId: item.course_offering_id })} />)}
    </View>
    {!snapshot.running ? <Button title="Start" onPress={start} /> : <Button title="Pause" variant="secondary" onPress={pause} />}
    <Button title="Finish & save" variant="outline" onPress={finish} loading={saveSession.isPending} />
    <Button title="Reset" variant="ghost" onPress={() => persist(fresh(snapshot.presetSeconds, snapshot.courseOfferingId))} />
    <Card style={styles.extras}><Text style={[styles.label, { color: colors.text }]}>Study tools</Text>
      <Button title="Goals" variant="ghost" onPress={() => router.push('/goals')} /><Button title="Revision plans" variant="ghost" onPress={() => router.push('/revision')} />
      <Button title="Past questions" variant="ghost" onPress={() => router.push('/past-questions')} /><Button title="View progress" variant="ghost" onPress={() => router.push('/progress')} />
    </Card>
  </ScrollView>;
}
function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme(); return <Pressable onPress={onPress} style={[styles.chip, { backgroundColor: selected ? colors.primary : colors.surfaceSecondary, borderColor: colors.border }]}>
    <Text style={{ color: selected ? colors.white : colors.text }}>{label}</Text></Pressable>;
}
const styles = StyleSheet.create({ content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xl * 2 }, title: { fontSize: FontSize.xl, fontWeight: '800' },
  timer: { alignItems: 'center', paddingVertical: Spacing.xl }, time: { fontSize: 56, fontWeight: '800', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm }, chip: { borderWidth: 1, borderRadius: Radius.full, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  label: { fontSize: FontSize.md, fontWeight: '800' }, extras: { gap: Spacing.sm } });
