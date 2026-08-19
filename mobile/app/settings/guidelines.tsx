import { ScrollView, StyleSheet, Text } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

const SECTIONS = [
  {
    title: 'Academic purpose',
    body: 'Studly is for organizing academic life: courses, study, results, finance, and institution communication. Use community spaces and course chat for coursework, not general social broadcasting.',
  },
  {
    title: 'Be respectful',
    body: 'Treat classmates, lecturers, and staff with respect. Harassment, bullying, hate speech, and discrimination are not allowed in discussions, chat, announcements, or any other area of the app.',
  },
  {
    title: 'No dangerous or illegal files',
    body: 'Do not upload executables, scripts, archives used to hide malware, or other dangerous documents. Shared files are validated on the server. Rejected or quarantined files are not delivered to other users.',
  },
  {
    title: 'Academic integrity',
    body: 'Do not use Studly to cheat, share exam answers during active assessments, or violate your institution’s academic honesty policies.',
  },
  {
    title: 'Report concerns',
    body: 'Use Report on discussions, messages, and other shared content. Moderators review reports, quarantined uploads, and audit actions. False or abusive reporting may itself be moderated.',
  },
  {
    title: 'Private area policy',
    body: 'Your private vault is encrypted and hidden, but it is not a space for illegal activity. Private items remain subject to these guidelines and applicable law. Encryption means the server cannot scan private file contents; dangerous file types are still blocked before storage.',
  },
];

export default function GuidelinesScreen() {
  const { colors } = useTheme();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.intro, { color: colors.textSecondary }]}>
        Studly academic community guidelines — they apply to every account, course space, and upload.
      </Text>
      {SECTIONS.map((s) => (
        <Card key={s.title} style={styles.card}>
          <Text style={[styles.title, { color: colors.text }]}>{s.title}</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>{s.body}</Text>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl, gap: Spacing.md },
  intro: { fontSize: FontSize.sm, lineHeight: 22, marginBottom: Spacing.sm },
  card: { gap: Spacing.sm },
  title: { fontSize: FontSize.md, fontWeight: '700' },
  body: { fontSize: FontSize.sm, lineHeight: 22 },
});
