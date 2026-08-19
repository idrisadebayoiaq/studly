import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

const SECTIONS = [
  {
    title: 'Acceptance',
    body: [
      'By creating an account or using Studly you agree to these Terms of Service.',
      'If you do not agree, do not use the app.',
    ],
  },
  {
    title: 'The service',
    body: [
      'Studly is an academic platform for students and staff: courses, timetable, results, notes, tasks, exams, finance tools, and academic community spaces.',
      'Direct messaging is available for academic collaboration. Public social feeds, follows, and status stories are not part of the product.',
    ],
  },
  {
    title: 'Your account',
    body: [
      'You are responsible for keeping your login credentials private.',
      'You must provide accurate academic affiliation information when requesting access.',
      'We may suspend accounts that violate these terms, community guidelines, or applicable law.',
    ],
  },
  {
    title: 'Acceptable use',
    body: [
      'Do not harass, impersonate, or share other people\'s private academic records.',
      'Do not upload malware, attempt to bypass security, or scrape the service.',
      'Do not use Studly to cheat on assessments or share exam content in violation of institution rules.',
    ],
  },
  {
    title: 'Content',
    body: [
      'You retain ownership of content you create (notes, messages, course work you author).',
      'You grant Studly a limited license to store and display that content so the service can function.',
      'Institution-owned records (official results, announcements) remain under the institution\'s control.',
    ],
  },
  {
    title: 'Liability',
    body: [
      'Studly is provided as-is for academic organization. We do not guarantee uninterrupted service.',
      'We are not responsible for academic outcomes, grading decisions, or institution policies.',
    ],
  },
  {
    title: 'Contact',
    body: [
      'Questions about these terms: quoreebadebayo@gmail.com',
      'Last updated: August 2026.',
    ],
  },
];

export default function TermsScreen() {
  const { colors } = useTheme();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.intro, { color: colors.textSecondary }]}>
        These terms govern your use of Studly. Please read them carefully.
      </Text>
      {SECTIONS.map((section) => (
        <Card key={section.title} style={styles.section}>
          <Text style={[styles.title, { color: colors.text }]}>{section.title}</Text>
          {section.body.map((line) => (
            <View key={line} style={styles.bulletRow}>
              <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]}>{line}</Text>
            </View>
          ))}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  intro: { fontSize: FontSize.sm, lineHeight: 22 },
  section: { gap: Spacing.sm },
  title: { fontSize: FontSize.md, fontWeight: '700' },
  bulletRow: { flexDirection: 'row', gap: Spacing.sm, paddingRight: Spacing.sm },
  bullet: { fontSize: FontSize.md, lineHeight: 22 },
  body: { flex: 1, fontSize: FontSize.sm, lineHeight: 22 },
});
