import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/contexts/ThemeContext';
import { Radius, Spacing } from '@/constants/theme';

type CreateItem = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  desc: string;
  href: string;
};

type CreateSection = {
  title: string;
  subtitle: string;
  items: CreateItem[];
};

const SECTIONS: CreateSection[] = [
  {
    title: 'Academics',
    subtitle: 'Organize courses and deadlines',
    items: [
      { icon: 'checkbox-outline', label: 'Task', desc: 'Assignment or to-do', href: '/tasks/create' },
      { icon: 'library-outline', label: 'Course', desc: 'Add a class', href: '/courses/create' },
      { icon: 'document-text-outline', label: 'Note', desc: 'Study notes', href: '/notes/create' },
      { icon: 'school-outline', label: 'Exam', desc: 'Exam date', href: '/exams/create' },
    ],
  },
  {
    title: 'Focus',
    subtitle: 'Goals, timer, and progress',
    items: [
      { icon: 'flag-outline', label: 'Goal', desc: 'Set a target', href: '/goals/create' },
      { icon: 'timer-outline', label: 'Study timer', desc: 'Focus session', href: '/study' },
      { icon: 'stats-chart-outline', label: 'Progress', desc: 'Goals & study time', href: '/progress' },
    ],
  },
  {
    title: 'Schedule',
    subtitle: 'See your week at a glance',
    items: [
      { icon: 'calendar-outline', label: 'Calendar', desc: 'Week overview', href: '/calendar' },
      { icon: 'camera-outline', label: 'Timetable', desc: 'Scan, import, or manual', href: '/timetable/method' },
    ],
  },
];

export default function CreateScreen() {
  const router = useRouter();
  const { colors, fontSize: fs } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const gap = Spacing.sm;
  const pad = Spacing.md;
  const colWidth = (width - pad * 2 - gap) / 2;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        paddingHorizontal: pad,
        paddingTop: Spacing.md,
        paddingBottom: insets.bottom + Spacing.xl,
        gap: Spacing.lg,
      }}>
      <View>
        <Text style={[styles.title, { color: colors.text, fontSize: fs.xxl }]}>Create</Text>
        <Text style={{ color: colors.textSecondary, fontSize: fs.sm, marginTop: 4 }}>
          Pick what you want to add
        </Text>
      </View>

      {SECTIONS.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text, fontSize: fs.md }]}>{section.title}</Text>
          <Text style={{ color: colors.textMuted, fontSize: fs.xs, marginBottom: Spacing.sm }}>
            {section.subtitle}
          </Text>
          <View style={[styles.grid, { gap }]}>
            {section.items.map((opt) => (
              <Pressable
                key={opt.href}
                onPress={() => router.push(opt.href as never)}
                style={[
                  styles.card,
                  {
                    width: section.items.length === 1 ? '100%' : colWidth,
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}>
                <View style={[styles.iconWrap, { backgroundColor: colors.surfaceSecondary }]}>
                  <Ionicons name={opt.icon} size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: fs.md }}>{opt.label}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: fs.xs, marginTop: 2 }}>{opt.desc}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  title: { fontWeight: '800' },
  section: {},
  sectionTitle: { fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    minHeight: 72,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
