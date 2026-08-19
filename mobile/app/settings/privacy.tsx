import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

const SECTIONS = [
  {
    title: 'What we collect',
    body: [
      'Account information you provide (email, display name, school details).',
      'Content you create in Studly: messages, tasks, notes, timetable, results, and profile data.',
      'Private area content is encrypted on your device before upload — we store encrypted blobs only.',
      'Device push notification tokens to deliver reminders and alerts.',
      'Usage data needed to operate the app (e.g. crash logs if enabled in a future release).',
    ],
  },
  {
    title: 'How we use your data',
    body: [
      'Provide core features: academic tools, timetable, chat, and academic communities.',
      'Send notifications you opt into (task/exam reminders, academic alerts).',
      'Keep your account secure with authentication and optional biometric login stored locally on your device.',
      'Moderate reported content per our Community Guidelines.',
    ],
  },
  {
    title: 'What we do not do',
    body: [
      'We do not sell your personal data.',
      'We do not read private vault content — it is encrypted with keys derived from your PIN on your device.',
      'We do not use your data for advertising profiles.',
    ],
  },
  {
    title: 'Storage & security',
    body: [
      'Data is stored in Supabase (PostgreSQL) with row-level security so users only access their own records.',
      'Private files use a separate storage bucket with signed URLs and short-lived access.',
      'Biometric login tokens are stored in your device secure enclave (Expo SecureStore) and require fingerprint to read.',
    ],
  },
  {
    title: 'Your choices',
    body: [
      'Edit or delete profile information in Settings → Edit Profile.',
      'Sign out at any time; biometric login data is cleared on sign out.',
      'Disable app lock and fingerprint login in Settings → Security.',
      'Block or report users who violate guidelines.',
      'Request account or data deletion by contacting support (see About).',
    ],
  },
  {
    title: 'Children & schools',
    body: [
      'Studly is designed for students. If you are under the age required in your region, use the app with a guardian\'s consent.',
      'School communities may have additional rules set by moderators.',
    ],
  },
  {
    title: 'Updates',
    body: [
      'We may update this policy as features change. Continued use after updates means you accept the revised policy.',
      'Last updated: August 2026.',
    ],
  },
];

export default function PrivacyScreen() {
  const { colors } = useTheme();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.intro, { color: colors.textSecondary }]}>
        Studly respects your privacy. This summary explains how we handle your information in plain language.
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
