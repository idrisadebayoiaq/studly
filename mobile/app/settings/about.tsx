import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useTheme } from '@/contexts/ThemeContext';
import { Card } from '@/components/ui/Card';
import { Spacing } from '@/constants/theme';

export default function AboutScreen() {
  const { colors, fontSize: fs } = useTheme();
  const version = Constants.expoConfig?.version ?? '2.1.0';
  const versionCode = Constants.expoConfig?.android?.versionCode;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Card style={styles.section}>
        <Text style={[styles.brand, { color: colors.text, fontSize: fs.xxl }]}>Studly</Text>
        <Text style={[styles.tagline, { color: colors.textSecondary, fontSize: fs.md }]}>Your student ecosystem</Text>
        <View style={[styles.metaRow, { borderColor: colors.border }]}>
          <Text style={[styles.meta, { color: colors.textMuted, fontSize: fs.sm }]}>
            Version {version}
            {versionCode ? ` (${versionCode})` : ''}
          </Text>
          <Text style={[styles.meta, { color: colors.textMuted, fontSize: fs.sm }]}>Android · iOS · Web</Text>
        </View>
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.title, { color: colors.text, fontSize: fs.md }]}>What Studly includes</Text>
        {[
          'Academic tools — courses, tasks, notes, exams, goals, timetable, results, finance',
          'Academic community — spaces, announcements, and direct chat',
          'Private vault — encrypted notes and documents',
          'Safety — reports, moderation, community guidelines',
        ].map((line) => (
          <Text key={line} style={[styles.bullet, { color: colors.textSecondary, fontSize: fs.sm }]}>
            • {line}
          </Text>
        ))}
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.title, { color: colors.text, fontSize: fs.md }]}>Support</Text>
        <Text style={[styles.bullet, { color: colors.textSecondary, fontSize: fs.sm }]}>
          For account or privacy requests, contact quoreebadebayo@gmail.com
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  section: { gap: Spacing.sm },
  brand: { fontWeight: '800' },
  tagline: {},
  metaRow: { marginTop: Spacing.sm, paddingTop: Spacing.sm, borderTopWidth: 1, gap: 4 },
  meta: {},
  title: { fontWeight: '700' },
  bullet: { lineHeight: 22 },
});
