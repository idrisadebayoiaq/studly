import { Linking, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

const SUPPORT_EMAIL = 'quoreebadebayo@gmail.com';

export default function SupportScreen() {
  const { colors } = useTheme();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Card style={styles.section}>
        <Text style={[styles.title, { color: colors.text }]}>How can we help?</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>
          For account access, privacy requests, data export, or to report a problem, email support.
        </Text>
        <Pressable onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}>
          <Text style={[styles.link, { color: colors.primary }]}>{SUPPORT_EMAIL}</Text>
        </Pressable>
      </Card>
      <Card style={styles.section}>
        <Text style={[styles.title, { color: colors.text }]}>What to include</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>
          • The email on your Studly account{'\n'}
          • A short description of the issue{'\n'}
          • Screenshots if something looks wrong{'\n'}
          • Device and OS (for example Android 15)
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  section: { gap: Spacing.sm },
  title: { fontSize: FontSize.md, fontWeight: '700' },
  body: { fontSize: FontSize.sm, lineHeight: 22 },
  link: { fontSize: FontSize.md, fontWeight: '700' },
});
