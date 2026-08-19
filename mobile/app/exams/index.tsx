import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchExams } from '@/services/academic';
import { fetchMyCourseExams } from '@/services/course-work';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';

function daysUntil(dateStr: string) {
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / 86400000));
}

export default function ExamsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const personal = useQuery({
    queryKey: ['exams', user?.id],
    queryFn: () => fetchExams(user!.id),
    enabled: !!user,
  });
  const official = useQuery({
    queryKey: ['course-exams', user?.id],
    queryFn: () => fetchMyCourseExams(user!.id),
    enabled: !!user,
  });

  if (personal.isLoading || official.isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.heading, { color: colors.text }]}>Exams</Text>
        <Button title="Add" onPress={() => router.push('/exams/create')} style={styles.addBtn} />
      </View>
      <ScrollView
        refreshControl={<RefreshControl refreshing={personal.isRefetching || official.isRefetching} onRefresh={() => { personal.refetch(); official.refetch(); }} tintColor={colors.primary} />}
        contentContainerStyle={styles.list}>
        <Text style={[styles.section, { color: colors.text }]}>Official</Text>
        {(official.data ?? []).map((item) => (
          <Pressable key={item.id} onPress={() => router.push(`/exams/official/${item.id}`)}>
          <Card style={styles.card}>
            <Text style={{ color: colors.success, fontSize: FontSize.xs, fontWeight: '800' }}>OFFICIAL · VERIFIED</Text>
            <View style={styles.row}>
              <View style={[styles.countdown, { backgroundColor: colors.surfaceSecondary }]}>
                <Text style={{ fontSize: FontSize.xl, fontWeight: '800', color: colors.warning }}>{daysUntil(item.exam_at)}</Text>
                <Text style={{ fontSize: FontSize.xs, color: colors.warning }}>days</Text>
              </View>
              <View style={styles.info}>
                <Text style={{ fontSize: FontSize.md, fontWeight: '700', color: colors.text }}>{item.title}</Text>
                <Text style={{ fontSize: FontSize.sm, color: colors.textSecondary, marginTop: 4 }}>
                  {new Date(item.exam_at).toLocaleString()}
                </Text>
                {item.location ? (
                  <Text style={{ fontSize: FontSize.xs, color: colors.textMuted, marginTop: 2 }}>{item.location}</Text>
                ) : null}
              </View>
            </View>
          </Card>
          </Pressable>
        ))}
        {!official.data?.length ? <Text style={{ color: colors.textMuted }}>No official exams.</Text> : null}
        <Text style={[styles.section, { color: colors.text }]}>Personal</Text>
        {(personal.data ?? []).map((item) => (
          <Pressable key={item.id} onPress={() => router.push(`/exams/${item.id}`)}>
            <Card style={styles.card}>
              <Text style={{ color: colors.warning, fontSize: FontSize.xs, fontWeight: '800' }}>PERSONAL · UNVERIFIED</Text>
              <Text style={{ color: colors.text, fontSize: FontSize.md, fontWeight: '700' }}>{item.title}</Text>
              <Text style={{ color: colors.textSecondary }}>{new Date(item.exam_date).toLocaleString()}</Text>
              {item.location ? <Text style={{ color: colors.textMuted }}>{item.location}</Text> : null}
            </Card>
          </Pressable>
        ))}
        {!personal.data?.length ? <Text style={{ color: colors.textMuted }}>No personal exams.</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.md },
  heading: { fontSize: FontSize.xl, fontWeight: '800' },
  addBtn: { paddingHorizontal: Spacing.md, minHeight: 40 },
  list: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xl },
  section: { fontSize: FontSize.lg, fontWeight: '800', marginVertical: Spacing.sm },
  card: { marginBottom: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.md },
  countdown: { alignItems: 'center', justifyContent: 'center', borderRadius: 12, padding: Spacing.sm, minWidth: 56 },
  info: { flex: 1 },
});
