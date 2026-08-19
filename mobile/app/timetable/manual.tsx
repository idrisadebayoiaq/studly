import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { DAY_NAMES, TimetableEntryDraft } from '@/types/timetable';

export default function ManualTimetableScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [semesterStart, setSemesterStart] = useState('');
  const [semesterEnd, setSemesterEnd] = useState('');
  const [entries, setEntries] = useState<TimetableEntryDraft[]>([]);
  const [day, setDay] = useState('1');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('10:00');
  const [subject, setSubject] = useState('');
  const [room, setRoom] = useState('');

  const addEntry = () => {
    if (!subject.trim()) {
      Alert.alert('Missing subject', 'Enter a subject name.');
      return;
    }
    setEntries((prev) => [
      ...prev,
      {
        day_of_week: parseInt(day, 10) || 1,
        start_time: startTime,
        end_time: endTime,
        subject: subject.trim(),
        room: room.trim() || undefined,
      },
    ]);
    setSubject('');
    setRoom('');
  };

  const continueToReview = () => {
    if (!semesterStart || !semesterEnd) {
      Alert.alert('Semester dates', 'Set semester start and end dates.');
      return;
    }
    if (entries.length === 0) {
      Alert.alert('No classes', 'Add at least one class.');
      return;
    }
    router.push({
      pathname: '/timetable/review',
      params: {
        source: 'manual',
        semesterStart,
        semesterEnd,
        entries: JSON.stringify(entries),
      },
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content}>
        <Input label="Semester start" value={semesterStart} onChangeText={setSemesterStart} placeholder="2026-09-15" />
        <Input label="Semester end" value={semesterEnd} onChangeText={setSemesterEnd} placeholder="2026-12-20" />

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Add class</Text>
        <Input label="Day (0=Sun … 6=Sat)" value={day} onChangeText={setDay} placeholder="1" />
        <Input label="Start time" value={startTime} onChangeText={setStartTime} placeholder="08:00" />
        <Input label="End time" value={endTime} onChangeText={setEndTime} placeholder="10:00" />
        <Input label="Subject" value={subject} onChangeText={setSubject} placeholder="Mathematics" />
        <Input label="Room" value={room} onChangeText={setRoom} placeholder="Room A102" />
        <Button title="Add class" onPress={addEntry} variant="secondary" icon={<Ionicons name="add" size={18} color={colors.text} />} />

        {entries.map((e, i) => (
          <Card key={i} style={styles.entryCard}>
            <Text style={{ color: colors.text, fontWeight: '600' }}>
              {DAY_NAMES[e.day_of_week]} · {e.start_time}–{e.end_time}
            </Text>
            <Text style={{ color: colors.textSecondary }}>{e.subject}{e.room ? ` · ${e.room}` : ''}</Text>
            <Pressable onPress={() => setEntries((prev) => prev.filter((_, j) => j !== i))}>
              <Text style={{ color: colors.error, fontSize: FontSize.sm, marginTop: 4 }}>Remove</Text>
            </Pressable>
          </Card>
        ))}

        <Button title="Continue to Review" onPress={continueToReview} style={{ marginTop: Spacing.md }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xl },
  sectionTitle: { fontSize: FontSize.lg, fontWeight: '700', marginTop: Spacing.sm },
  entryCard: { gap: 4 },
});
