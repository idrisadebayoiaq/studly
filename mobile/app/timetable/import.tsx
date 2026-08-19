import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { parseCsvTimetable, parseIcsTimetable } from '@/services/timetable';
import { withAppLockSuppressed } from '@/lib/app-lock-gate';
import { Spacing } from '@/constants/theme';

const CSV_TEMPLATE = `day,start_time,end_time,subject,course_code,room,lecturer
Monday,08:00,10:00,Mathematics,MTH101,Room A102,
Monday,10:00,12:00,Computer Science,CSC201,Room B204,Mr. John`;

export default function ImportTimetableScreen() {
  const router = useRouter();
  const { colors, fontSize: fs } = useTheme();
  const [semesterStart, setSemesterStart] = useState('');
  const [semesterEnd, setSemesterEnd] = useState('');
  const [fileContent, setFileContent] = useState('');
  const [fileKind, setFileKind] = useState<'csv' | 'ics'>('csv');

  const pickFile = async () => {
    await withAppLockSuppressed(async () => {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'text/calendar', '*/*'],
      });
      if (result.canceled || !result.assets[0]) return;
      const name = result.assets[0].name?.toLowerCase() ?? '';
      const response = await fetch(result.assets[0].uri);
      const text = await response.text();
      setFileContent(text);
      setFileKind(name.endsWith('.ics') || text.includes('BEGIN:VCALENDAR') ? 'ics' : 'csv');
    });
  };

  const continueToReview = () => {
    if (!semesterStart || !semesterEnd) {
      Alert.alert('Semester dates', 'Set semester start and end dates.');
      return;
    }
    const content = fileContent || CSV_TEMPLATE;
    const entries =
      fileKind === 'ics' || content.includes('BEGIN:VCALENDAR')
        ? parseIcsTimetable(content)
        : parseCsvTimetable(content);
    if (entries.length === 0) {
      Alert.alert('Parse error', 'Could not parse CSV or ICS. Check the file format.');
      return;
    }
    router.push({
      pathname: '/timetable/review',
      params: { source: 'import', semesterStart, semesterEnd, entries: JSON.stringify(entries) },
    });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.hint, { color: colors.textSecondary, fontSize: fs.sm }]}>
        Import a CSV spreadsheet or an ICS calendar export from your school portal.
      </Text>
      <Input label="Semester start" value={semesterStart} onChangeText={setSemesterStart} placeholder="2026-09-15" />
      <Input label="Semester end" value={semesterEnd} onChangeText={setSemesterEnd} placeholder="2026-12-20" />
      <Button title="Pick CSV or ICS file" onPress={pickFile} variant="secondary" />
      {fileContent ? (
        <Text style={[styles.hint, { color: colors.primary, fontSize: fs.xs }]}>
          Loaded {fileKind.toUpperCase()} ({fileContent.length} chars)
        </Text>
      ) : null}
      <Input
        label="Or paste CSV / ICS"
        value={fileContent}
        onChangeText={(t) => {
          setFileContent(t);
          setFileKind(t.includes('BEGIN:VCALENDAR') ? 'ics' : 'csv');
        }}
        multiline
        numberOfLines={6}
        placeholder={CSV_TEMPLATE}
        style={{ minHeight: 120, textAlignVertical: 'top' }}
      />
      <Button title="Continue to Review" onPress={continueToReview} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xl },
  hint: {},
});
