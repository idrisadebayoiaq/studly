import { ScrollView, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

const LINKS = [
  ['Tasks', 'checkbox-outline', '/tasks'],
  ['Official assignments', 'document-text-outline', '/assignments'],
  ['Personal + official exams', 'calendar-outline', '/exams'],
  ['Notes', 'reader-outline', '/notes'],
  ['Goals', 'flag-outline', '/goals'],
  ['Study timer', 'timer-outline', '/study'],
  ['Revision plans', 'refresh-outline', '/revision'],
  ['Past questions', 'help-circle-outline', '/past-questions'],
  ['Academic results', 'ribbon-outline', '/results'],
] as const;

export default function PlannerHubScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text }]}>Planner</Text>
      <Text style={{ color: colors.textSecondary }}>Plan your work and keep official coursework in one place.</Text>
      <View style={styles.grid}>
        {LINKS.map(([label, icon, href]) => (
          <Pressable key={href} onPress={() => router.push(href)}>
            <Card style={styles.card}>
              <Ionicons name={icon} size={25} color={colors.primary} />
              <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Card>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, paddingBottom: Spacing.xl * 2, gap: Spacing.sm },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  grid: { gap: Spacing.sm, marginTop: Spacing.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  label: { flex: 1, fontSize: FontSize.md, fontWeight: '700' },
});
