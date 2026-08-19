import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

/** Personal course creation is retired. Official courses come from scoped offerings. */
export default function CreateCourseScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.text }]}>Official courses only</Text>
      <Card style={styles.card}>
        <Text style={{ color: colors.textSecondary, lineHeight: 22 }}>
          Personal course entries are no longer used for institutional enrollment. Browse the
          catalog for offerings that match your verified programme and level, or redeem a course
          join code issued by staff.
        </Text>
        <Button title="Browse catalog" onPress={() => router.replace('/courses')} />
        <Button title="Enter join code" variant="secondary" onPress={() => router.push('/courses/join')} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: Spacing.lg, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  card: { gap: Spacing.md },
});
