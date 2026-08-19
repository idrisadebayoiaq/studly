import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { confirmTimetable, reviewTimetableOcrJob } from '@/services/timetable';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { DAY_NAMES, TimetableEntryDraft, TimetableSource } from '@/types/timetable';
import { FontSize, Spacing } from '@/constants/theme';

const emptyDraft = (): TimetableEntryDraft => ({
  day_of_week: 1,
  start_time: '09:00',
  end_time: '10:00',
  subject: '',
  course_code: '',
  room: '',
  lecturer: '',
  reminder_minutes: 15,
});

export default function TimetableReviewScreen() {
  const { source, semesterStart, semesterEnd, entries: entriesJson, jobId } = useLocalSearchParams<{
    source: string;
    semesterStart: string;
    semesterEnd: string;
    entries: string;
    jobId?: string;
  }>();
  const { user } = useAuth();
  const { colors, fontSize: fs } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [entries, setEntries] = useState<TimetableEntryDraft[]>(() => JSON.parse(entriesJson ?? '[]'));
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draft, setDraft] = useState<TimetableEntryDraft>(emptyDraft());
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  );

  const mutation = useMutation({
    mutationFn: async () => {
      if (source === 'scan') {
        if (!jobId) throw new Error('OCR review job is missing.');
        await reviewTimetableOcrJob(jobId, entries);
      }
      return confirmTimetable(
        user!.id,
        (source as TimetableSource) ?? 'manual',
        semesterStart!,
        semesterEnd!,
        entries,
        { timezone, ocrJobId: source === 'scan' ? jobId : undefined }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timetable'] });
      Alert.alert('Timetable active', 'Your schedule is live and lecture reminders are scheduled.');
      router.replace('/(tabs)/schedule');
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const startEdit = (index: number) => {
    setEditingIndex(index);
    setDraft({ ...entries[index] });
  };

  const startAdd = () => {
    setEditingIndex(-1);
    setDraft(emptyDraft());
  };

  const saveDraft = () => {
    if (!draft.subject.trim() || !draft.start_time || !draft.end_time) {
      Alert.alert('Missing fields', 'Subject, start time, and end time are required.');
      return;
    }
    if (editingIndex === -1) {
      setEntries((prev) => [...prev, { ...draft, subject: draft.subject.trim() }]);
    } else if (editingIndex != null) {
      setEntries((prev) => prev.map((e, i) => (i === editingIndex ? { ...draft, subject: draft.subject.trim() } : e)));
    }
    setEditingIndex(null);
  };

  const removeEntry = (index: number) => {
    Alert.alert('Remove class', `Delete ${entries[index].subject}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => setEntries((prev) => prev.filter((_, i) => i !== index)),
      },
    ]);
  };

  const confirm = () => {
    if (!entries.length) {
      Alert.alert('Empty timetable', 'Add at least one class before confirming.');
      return;
    }
    mutation.mutate();
  };

  const grouped = DAY_NAMES.map((day, i) => ({
    day,
    items: entries
      .map((e, index) => ({ e, index }))
      .filter(({ e }) => e.day_of_week === i),
  })).filter((g) => g.items.length > 0);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text, fontSize: fs.xl }]}>Review your timetable</Text>
      <Text style={[styles.sub, { color: colors.textSecondary, fontSize: fs.sm }]}>
        {semesterStart} → {semesterEnd}
      </Text>
      <Text style={[styles.sub, { color: colors.textMuted, fontSize: fs.xs }]}>
        Edit or remove rows, then confirm to activate reminders.
      </Text>
      <Input
        label="Timezone"
        value={timezone}
        onChangeText={setTimezone}
        placeholder="Africa/Lagos"
      />

      {editingIndex !== null ? (
        <Card style={styles.editor}>
          <Text style={[styles.editorTitle, { color: colors.text, fontSize: fs.md }]}>
            {editingIndex === -1 ? 'Add class' : 'Edit class'}
          </Text>
          <Input label="Subject" value={draft.subject} onChangeText={(v) => setDraft((d) => ({ ...d, subject: v }))} />
          <Input
            label="Day (0=Sun … 6=Sat)"
            value={String(draft.day_of_week)}
            keyboardType="number-pad"
            onChangeText={(v) =>
              setDraft((d) => ({ ...d, day_of_week: Math.min(6, Math.max(0, Number(v) || 0)) }))
            }
          />
          <View style={styles.row}>
            <View style={styles.half}>
              <Input
                label="Start"
                value={draft.start_time}
                onChangeText={(v) => setDraft((d) => ({ ...d, start_time: v }))}
                placeholder="09:00"
              />
            </View>
            <View style={styles.half}>
              <Input
                label="End"
                value={draft.end_time}
                onChangeText={(v) => setDraft((d) => ({ ...d, end_time: v }))}
                placeholder="10:00"
              />
            </View>
          </View>
          <Input label="Room" value={draft.room ?? ''} onChangeText={(v) => setDraft((d) => ({ ...d, room: v }))} />
          <Input
            label="Course code"
            value={draft.course_code ?? ''}
            onChangeText={(v) => setDraft((d) => ({ ...d, course_code: v }))}
          />
          <Input
            label="Lecturer"
            value={draft.lecturer ?? ''}
            onChangeText={(v) => setDraft((d) => ({ ...d, lecturer: v }))}
          />
          <View style={styles.row}>
            <Button title="Save" onPress={saveDraft} style={styles.half} />
            <Button title="Cancel" variant="ghost" onPress={() => setEditingIndex(null)} style={styles.half} />
          </View>
        </Card>
      ) : null}

      {grouped.map(({ day, items }) => (
        <View key={day} style={styles.dayGroup}>
          <Text style={[styles.dayTitle, { color: colors.primary }]}>{day.toUpperCase()}</Text>
          {items.map(({ e: item, index }) => (
            <Card key={`${day}-${index}`} style={styles.entry}>
              <Text style={[styles.time, { color: colors.text }]}>
                {item.start_time} – {item.end_time}
              </Text>
              <Text style={[styles.subject, { color: colors.text }]}>{item.subject}</Text>
              {item.room ? <Text style={{ color: colors.textMuted }}>{item.room}</Text> : null}
              {source === 'scan' && item.confidence != null ? (
                <Text
                  style={{
                    color: item.confidence < 0.7 ? colors.warning : colors.success,
                    fontSize: FontSize.xs,
                    fontWeight: '700',
                  }}>
                  OCR confidence {Math.round(item.confidence * 100)}%
                  {item.confidence < 0.7 ? ' · Check carefully' : ''}
                </Text>
              ) : null}
              <View style={styles.actions}>
                <Pressable onPress={() => startEdit(index)}>
                  <Text style={{ color: colors.primary, fontSize: FontSize.sm, fontWeight: '600' }}>Edit</Text>
                </Pressable>
                <Pressable onPress={() => removeEntry(index)}>
                  <Text style={{ color: colors.error, fontSize: FontSize.sm, fontWeight: '600' }}>Delete</Text>
                </Pressable>
              </View>
            </Card>
          ))}
        </View>
      ))}

      {entries.length === 0 ? (
        <Text style={{ color: colors.textMuted, textAlign: 'center' }}>No classes yet — add one below.</Text>
      ) : null}

      {editingIndex === null ? (
        <Button title="Add class" variant="outline" onPress={startAdd} />
      ) : null}

      <Button title="Confirm Timetable" onPress={confirm} loading={mutation.isPending} />
      <Button title="Start over" onPress={() => router.replace('/timetable/method')} variant="ghost" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: Spacing.xl, gap: Spacing.md },
  title: { fontWeight: '800' },
  sub: {},
  dayGroup: { gap: Spacing.sm },
  dayTitle: { fontSize: FontSize.sm, fontWeight: '700', letterSpacing: 1 },
  entry: { gap: 2 },
  time: { fontSize: FontSize.sm, fontWeight: '600' },
  subject: { fontSize: FontSize.md, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: Spacing.lg, marginTop: 6 },
  editor: { gap: Spacing.sm },
  editorTitle: { fontWeight: '700' },
  row: { flexDirection: 'row', gap: Spacing.sm },
  half: { flex: 1 },
});
