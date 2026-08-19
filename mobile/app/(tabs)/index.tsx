import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useRoles } from '@/contexts/RoleContext';
import { fetchTodayTasks, fetchHomeStats } from '@/services/academic';
import { getFinanceSummary } from '@/services/finance';
import { fetchProfile } from '@/services/profiles';
import { fetchUnreadCount } from '@/services/notifications';
import {
  fetchActiveTimetable,
  fetchTimetableEntries,
  formatTime,
  getCurrentOrNextLecture,
  getTodayEntries,
} from '@/services/timetable';
import { Card } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { PrivateTrigger } from '@/components/private/PrivateTrigger';
import { Button } from '@/components/ui/Button';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import type { Task } from '@/types/academic';

function TaskRow({ task, colors }: { task: Task; colors: ReturnType<typeof useTheme>['colors'] }) {
  return (
    <View style={styles.taskRow}>
      <View style={[styles.checkbox, { borderColor: colors.border }]}>
        {task.status === 'completed' ? <Ionicons name="checkmark" size={14} color={colors.success} /> : null}
      </View>
      <View style={styles.taskInfo}>
        <Text style={[styles.taskTitle, { color: colors.text }]} numberOfLines={1}>{task.title}</Text>
        {task.courses?.name ? <Text style={[styles.taskCourse, { color: colors.textMuted }]}>{task.courses.name}</Text> : null}
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { activeRole } = useRoles();
  const router = useRouter();

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: () => fetchProfile(user!.id),
    enabled: !!user,
  });

  const { data: timetable } = useQuery({
    queryKey: ['timetable', user?.id],
    queryFn: () => fetchActiveTimetable(user!.id),
    enabled: !!user,
  });

  const { data: entries = [] } = useQuery({
    queryKey: ['timetable-entries', timetable?.id],
    queryFn: () => fetchTimetableEntries(timetable!.id),
    enabled: !!timetable?.id,
  });

  const { data: todayTasks = [], isLoading: tasksLoading } = useQuery({
    queryKey: ['tasks-today', user?.id],
    queryFn: () => fetchTodayTasks(user!.id),
    enabled: !!user,
  });

  const { data: stats } = useQuery({
    queryKey: ['home-stats', user?.id],
    queryFn: () => fetchHomeStats(user!.id),
    enabled: !!user,
  });

  const { data: unread = 0 } = useQuery({
    queryKey: ['notifications-unread', user?.id],
    queryFn: () => fetchUnreadCount(user!.id),
    enabled: !!user,
  });

  const { data: financeSummary } = useQuery({
    queryKey: ['finance-summary', user?.id],
    queryFn: getFinanceSummary,
    enabled: !!user,
    retry: false,
  });

  if (profileLoading || tasksLoading) return <LoadingScreen />;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const dateStr = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const lecture = getCurrentOrNextLecture(entries);
  const todaySchedule = getTodayEntries(entries);

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <PrivateTrigger>
          <Avatar uri={profile?.avatar_url} name={profile?.display_name} size={48} />
        </PrivateTrigger>
        <View style={styles.headerText}>
          <Text style={[styles.greeting, { color: colors.text }]}>
            {greeting}, {profile?.display_name?.split(' ')[0] ?? 'Student'} 👋
          </Text>
          <Text style={[styles.date, { color: colors.textSecondary }]}>
            {dateStr}
            {activeRole
              ? ` · ${activeRole.role.replaceAll('_', ' ')}`
              : ''}
          </Text>
        </View>
        <Pressable style={[styles.bell, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => router.push('/notifications')}>
          <Ionicons name="notifications-outline" size={22} color={colors.text} />
          {unread > 0 ? (
            <View style={[styles.badge, { backgroundColor: colors.error }]}>
              <Text style={[styles.badgeText, { color: colors.onError }]}>{unread > 9 ? '9+' : unread}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <View style={styles.quickRow}>
        <Pressable style={[styles.quick, { backgroundColor: colors.primaryMuted }]} onPress={() => router.push('/study')}>
          <Ionicons name="timer-outline" size={20} color={colors.primary} />
          <Text style={[styles.quickText, { color: colors.primary }]}>Study</Text>
        </Pressable>
        <Pressable style={[styles.quick, { backgroundColor: colors.primaryMuted }]} onPress={() => router.push('/calendar')}>
          <Ionicons name="calendar-outline" size={20} color={colors.primary} />
          <Text style={[styles.quickText, { color: colors.primary }]}>Calendar</Text>
        </Pressable>
        <Pressable style={[styles.quick, { backgroundColor: colors.primaryMuted }]} onPress={() => router.push('/progress')}>
          <Ionicons name="stats-chart-outline" size={20} color={colors.primary} />
          <Text style={[styles.quickText, { color: colors.primary }]}>Progress</Text>
        </Pressable>
      </View>

      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="book-outline" size={20} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>Current / Next Lecture</Text>
        </View>
        {!timetable ? (
          <>
            <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>No timetable yet</Text>
            <Button title="Add Timetable" onPress={() => router.push('/timetable/method')} style={{ marginTop: Spacing.sm }} />
          </>
        ) : lecture ? (
          <>
            {lecture.status === 'now' ? (
              <View style={[styles.nowBadge, { backgroundColor: colors.error }]}>
                <Text style={[styles.nowText, { color: colors.onError }]}>NOW</Text>
              </View>
            ) : (
              <Text style={[styles.countdown, { color: colors.primary }]}>
                Starts in {lecture.minutesUntil} min
              </Text>
            )}
            <Text style={[styles.lectureSubject, { color: colors.text }]}>{lecture.entry.subject}</Text>
            <Text style={{ color: colors.textSecondary }}>
              {formatTime(lecture.entry.start_time)} – {formatTime(lecture.entry.end_time)}
              {lecture.entry.room ? ` · ${lecture.entry.room}` : ''}
            </Text>
          </>
        ) : (
          <Text style={{ color: colors.textMuted }}>No more classes today.</Text>
        )}
      </Card>

      <Card style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardHeader}>
            <Ionicons name="calendar-outline" size={20} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.text }]}>Today's Schedule</Text>
          </View>
          {timetable ? (
            <Pressable onPress={() => router.push('/timetable/index')}>
              <Text style={[styles.seeAll, { color: colors.primary }]}>Edit</Text>
            </Pressable>
          ) : null}
        </View>
        {todaySchedule.length === 0 ? (
          <Text style={{ color: colors.textMuted }}>Nothing scheduled for today.</Text>
        ) : (
          todaySchedule.map((e) => (
            <View key={e.id} style={styles.scheduleRow}>
              <Text style={[styles.scheduleTime, { color: colors.textMuted }]}>
                {formatTime(e.start_time)}
              </Text>
              <Text style={[styles.scheduleSubject, { color: colors.text }]}>{e.subject}</Text>
            </View>
          ))
        )}
      </Card>

      <Card style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardHeader}>
            <Ionicons name="checkbox-outline" size={20} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.text }]}>Today's Tasks</Text>
          </View>
          <Pressable onPress={() => router.push('/tasks')}>
            <Text style={[styles.seeAll, { color: colors.primary }]}>See all</Text>
          </Pressable>
        </View>
        {todayTasks.length === 0 ? (
          <Text style={{ color: colors.textMuted }}>No tasks due today.</Text>
        ) : (
          todayTasks.map((t) => <TaskRow key={t.id} task={t} colors={colors} />)
        )}
      </Card>

      <Pressable onPress={() => router.push('/academic-community')}>
        <Card style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardHeader}>
              <Ionicons name="people-outline" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>Academic community</Text>
            </View>
            <Text style={[styles.seeAll, { color: colors.primary }]}>Open</Text>
          </View>
          <Text style={{ color: colors.textSecondary }}>
            Scoped course and programme discussions for your verified access.
          </Text>
        </Card>
      </Pressable>

      <Pressable onPress={() => router.push('/finance')}>
        <Card style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardHeader}>
              <Ionicons name="wallet-outline" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>Finance</Text>
            </View>
            <Text style={[styles.seeAll, { color: colors.primary }]}>Open</Text>
          </View>
          <Text style={[styles.financeTotal, { color: colors.primary }]}>
            {new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(
              financeSummary?.total_spent ?? 0
            )}
          </Text>
          <Text style={{ color: colors.textSecondary }}>
            {financeSummary?.expense_count ?? 0} expenses tracked
          </Text>
        </Card>
      </Pressable>

      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="stats-chart-outline" size={20} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>Productivity</Text>
        </View>
        <View style={styles.statsGrid}>
          {[
            { v: `${stats?.studyHours ?? 0}h ${stats?.studyMinutes ?? 0}m`, l: 'Study time' },
            { v: `${stats?.tasksCompleted ?? 0}/${stats?.tasksTotal ?? 0}`, l: 'Tasks' },
            { v: `${stats?.goalProgress ?? 0}%`, l: 'Goals' },
          ].map((s) => (
            <View key={s.l} style={[styles.statBox, { backgroundColor: colors.surfaceSecondary }]}>
              <Text style={[styles.statValue, { color: colors.text }]}>{s.v}</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>{s.l}</Text>
            </View>
          ))}
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  headerText: { flex: 1 },
  greeting: { fontSize: FontSize.xl, fontWeight: '800' },
  date: { fontSize: FontSize.sm, marginTop: 4 },
  bell: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, borderRadius: 8, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { fontSize: 10, fontWeight: '700' },
  quickRow: { flexDirection: 'row', gap: Spacing.sm },
  quick: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: Spacing.md, borderRadius: Radius.md },
  quickText: { fontWeight: '700', fontSize: FontSize.sm },
  card: { gap: Spacing.sm },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  cardTitle: { fontSize: FontSize.md, fontWeight: '700' },
  seeAll: { fontSize: FontSize.sm, fontWeight: '600' },
  emptyTitle: { fontSize: FontSize.md, fontWeight: '600' },
  nowBadge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, marginBottom: 4 },
  nowText: { fontSize: FontSize.xs, fontWeight: '800' },
  countdown: { fontSize: FontSize.sm, fontWeight: '600', marginBottom: 4 },
  lectureSubject: { fontSize: FontSize.lg, fontWeight: '700' },
  scheduleRow: { flexDirection: 'row', gap: Spacing.md, paddingVertical: 4 },
  scheduleTime: { width: 72, fontSize: FontSize.sm },
  scheduleSubject: { flex: 1, fontSize: FontSize.md, fontWeight: '500' },
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 6 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  taskInfo: { flex: 1 },
  taskTitle: { fontSize: FontSize.md, fontWeight: '500' },
  taskCourse: { fontSize: FontSize.xs },
  statsGrid: { flexDirection: 'row', gap: Spacing.sm },
  statBox: { flex: 1, borderRadius: Radius.md, padding: Spacing.sm, alignItems: 'center' },
  statValue: { fontSize: FontSize.md, fontWeight: '800' },
  statLabel: { fontSize: FontSize.xs, marginTop: 2 },
  financeTotal: { fontSize: FontSize.xl, fontWeight: '900' },
});
