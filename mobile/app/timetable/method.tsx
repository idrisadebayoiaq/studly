import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { Card } from '@/components/ui/Card';
import { FontSize, Radius, Spacing } from '@/constants/theme';

const OPTIONS = [
  {
    icon: 'camera-outline' as const,
    label: 'Scan Timetable',
    desc: 'Take a photo — we extract your classes for review',
    href: '/timetable/scan',
    color: '#5C3D2E',
  },
  {
    icon: 'create-outline' as const,
    label: 'Manual Entry',
    desc: 'Add classes yourself — day, time, subject, room',
    href: '/timetable/manual',
    color: '#7A5544',
  },
  {
    icon: 'document-outline' as const,
    label: 'Import File',
    desc: 'Upload CSV or calendar file',
    href: '/timetable/import',
    color: '#9A7B6A',
  },
];

export default function TimetableMethodScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text }]}>Add your timetable</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Choose how you'd like to set up your schedule
      </Text>

      {OPTIONS.map((opt) => (
        <Pressable key={opt.href} onPress={() => router.push(opt.href as never)}>
          <Card style={styles.card}>
            <View style={[styles.iconWrap, { backgroundColor: colors.primaryMuted }]}>
              <Ionicons name={opt.icon} size={28} color={opt.color} />
            </View>
            <View style={styles.textWrap}>
              <Text style={[styles.label, { color: colors.text }]}>{opt.label}</Text>
              <Text style={[styles.desc, { color: colors.textMuted }]}>{opt.desc}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </Card>
        </Pressable>
      ))}

      <Text style={[styles.footer, { color: colors.textMuted }]}>
        You can review and edit everything before your schedule goes live.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: Spacing.xl },
  title: { fontSize: FontSize.xxl, fontWeight: '800' },
  subtitle: { fontSize: FontSize.md, marginTop: 4, marginBottom: Spacing.lg },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.sm },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: { flex: 1 },
  label: { fontSize: FontSize.md, fontWeight: '700' },
  desc: { fontSize: FontSize.sm, marginTop: 2 },
  footer: { fontSize: FontSize.sm, textAlign: 'center', marginTop: Spacing.lg },
});
