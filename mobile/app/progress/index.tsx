import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchGoals, fetchHomeStats, fetchStudySessions, fetchTasks } from '@/services/academic';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { Spacing } from '@/constants/theme';

export default function ProgressScreen() {
  const { user } = useAuth();
  const { colors, fontSize: fs } = useTheme();
  const router = useRouter();

  const { data: stats, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['home-stats', user?.id],
    queryFn: () => fetchHomeStats(user!.id),
    enabled: !!user,
  });

  const { data: sessions = [] } = useQuery({
    queryKey: ['study-sessions', user?.id],
    queryFn: () => fetchStudySessions(user!.id, 14),
    enabled: !!user,
  });

  const { data: goals = [] } = useQuery({
    queryKey: ['goals', user?.id],
    queryFn: () => fetchGoals(user!.id),
    enabled: !!user,
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', user?.id],
    queryFn: () => fetchTasks(user!.id),
    enabled: !!user,
  });

  if (isLoading) return <LoadingScreen />;

  const completedTasks = tasks.filter((t) => t.status === 'completed').length;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
      <Text style={[styles.title, { color: colors.text, fontSize: fs.xl }]}>Your progress</Text>
      <Text style={[styles.sub, { color: colors.textSecondary, fontSize: fs.sm }]}>Study time, goals, and tasks</Text>

      <View style={styles.statsRow}>
        <Card style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.primary, fontSize: fs.xxl }]}>
            {stats?.studyHours ?? 0}h {stats?.studyMinutes ?? 0}m
          </Text>
          <Text style={[styles.statLabel, { color: colors.textMuted, fontSize: fs.xs }]}>This week</Text>
        </Card>
        <Card style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.primary, fontSize: fs.xxl }]}>{stats?.goalProgress ?? 0}%</Text>
          <Text style={[styles.statLabel, { color: colors.textMuted, fontSize: fs.xs }]}>Goals</Text>
        </Card>
      </View>

      <Card style={styles.stat}>
        <Text style={[styles.statValue, { color: colors.primary, fontSize: fs.xxl }]}>
          {completedTasks}/{tasks.length}
        </Text>
        <Text style={[styles.statLabel, { color: colors.textMuted, fontSize: fs.xs }]}>Tasks completed</Text>
      </Card>

      <Button title="Start study timer" onPress={() => router.push('/study')} style={{ marginTop: Spacing.sm }} />

      <Text style={[styles.section, { color: colors.textMuted, fontSize: fs.xs }]}>Goals</Text>
      {goals.length === 0 ? (
        <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>No goals yet</Text>
      ) : (
        goals.map((g) => {
          const pct = g.target_value ? Math.min(100, Math.round((g.current_value / g.target_value) * 100)) : 0;
          return (
            <Card key={g.id} style={styles.goal}>
              <Text style={[styles.goalTitle, { color: colors.text, fontSize: fs.md }]}>{g.title}</Text>
              <View style={[styles.barBg, { backgroundColor: colors.surfaceSecondary }]}>
                <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: colors.primary }]} />
              </View>
              <Text style={{ color: colors.textMuted, fontSize: fs.xs }}>
                {g.current_value}
                {g.unit ? ` ${g.unit}` : ''}
                {g.target_value ? ` / ${g.target_value}` : ''} · {pct}%
              </Text>
            </Card>
          );
        })
      )}

      <Text style={[styles.section, { color: colors.textMuted, fontSize: fs.xs }]}>Recent study sessions</Text>
      {sessions.length === 0 ? (
        <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>No sessions logged yet</Text>
      ) : (
        sessions.slice(0, 10).map((s) => (
          <Pressable key={s.id}>
            <Card style={styles.session}>
              <Ionicons name="timer-outline" size={20} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '600', fontSize: fs.sm }}>
                  {Math.floor(s.duration_seconds / 60)} min
                  {s.courses?.name ? ` · ${s.courses.name}` : ''}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: fs.xs }}>
                  {new Date(s.started_at).toLocaleString()}
                </Text>
              </View>
            </Card>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  title: { fontWeight: '800' },
  sub: {},
  statsRow: { flexDirection: 'row', gap: Spacing.sm },
  stat: { flex: 1, alignItems: 'center', paddingVertical: Spacing.md },
  statValue: { fontWeight: '800' },
  statLabel: { marginTop: 4 },
  section: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: Spacing.sm },
  goal: { gap: Spacing.sm },
  goalTitle: { fontWeight: '700' },
  barBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  session: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
});
