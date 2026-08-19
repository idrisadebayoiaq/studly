import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchExams, fetchStudySessions, fetchTasks } from '@/services/academic';
import { fetchActiveTimetable, fetchTimetableEntries } from '@/services/timetable';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { Spacing } from '@/constants/theme';

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default function CalendarScreen() {
  const { user } = useAuth();
  const { colors, fontSize: fs } = useTheme();
  const router = useRouter();
  const [selected, setSelected] = useState(() => startOfDay(new Date()));

  const weekStart = useMemo(() => {
    const d = startOfDay(selected);
    const day = d.getDay();
    return addDays(d, day === 0 ? -6 : 1 - day);
  }, [selected]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  const { data: tasks = [], isLoading: tasksLoading } = useQuery({
    queryKey: ['tasks', user?.id],
    queryFn: () => fetchTasks(user!.id),
    enabled: !!user,
  });

  const { data: exams = [] } = useQuery({
    queryKey: ['exams', user?.id],
    queryFn: () => fetchExams(user!.id),
    enabled: !!user,
  });

  const { data: sessions = [] } = useQuery({
    queryKey: ['study-sessions', user?.id],
    queryFn: () => fetchStudySessions(user!.id, 60),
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

  if (tasksLoading) return <LoadingScreen />;

  const selectedKey = ymd(selected);
  const dayTasks = tasks.filter((t) => t.due_date && t.due_date.startsWith(selectedKey));
  const dayExams = exams.filter((e) => e.exam_date && e.exam_date.startsWith(selectedKey));
  const dayLectures = entries.filter((e) => e.day_of_week === selected.getDay());
  const daySessions = sessions.filter((s) => s.started_at?.startsWith(selectedKey));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text, fontSize: fs.xl }]}>Calendar</Text>
      <Text style={[styles.sub, { color: colors.textSecondary, fontSize: fs.sm }]}>
        Lectures, tasks, and exams this week
      </Text>

      <View style={styles.week}>
        {days.map((d) => {
          const active = ymd(d) === selectedKey;
          return (
            <Pressable
              key={ymd(d)}
              onPress={() => setSelected(startOfDay(d))}
              style={[
                styles.day,
                {
                  backgroundColor: active ? colors.primary : colors.surfaceSecondary,
                  borderColor: colors.border,
                },
              ]}>
              <Text style={{ color: active ? colors.white : colors.textMuted, fontSize: fs.xs }}>
                {d.toLocaleDateString(undefined, { weekday: 'short' })}
              </Text>
              <Text style={{ color: active ? colors.white : colors.text, fontWeight: '700', fontSize: fs.md }}>
                {d.getDate()}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.section, { color: colors.textMuted, fontSize: fs.xs }]}>Lectures</Text>
      {dayLectures.length === 0 ? (
        <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>No lectures</Text>
      ) : (
        dayLectures.map((e) => (
          <Card key={e.id} style={styles.item}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: fs.md }}>{e.subject}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>
              {e.start_time?.slice(0, 5)}–{e.end_time?.slice(0, 5)}
              {e.room ? ` · ${e.room}` : ''}
            </Text>
          </Card>
        ))
      )}

      <Text style={[styles.section, { color: colors.textMuted, fontSize: fs.xs }]}>Study sessions</Text>
      {daySessions.length === 0 ? (
        <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>No study sessions</Text>
      ) : (
        daySessions.map((s) => (
          <Card key={s.id} style={styles.item}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: fs.md }}>
              {Math.round((s.duration_seconds ?? 0) / 60)} min study
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>
              {(s as any).courses?.name ?? 'General'} · {new Date(s.started_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </Card>
        ))
      )}

      <Text style={[styles.section, { color: colors.textMuted, fontSize: fs.xs }]}>Tasks due</Text>
      {dayTasks.length === 0 ? (
        <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>No tasks due</Text>
      ) : (
        dayTasks.map((t) => (
          <Pressable key={t.id} onPress={() => router.push('/tasks')}>
            <Card style={styles.item}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: fs.md }}>{t.title}</Text>
              <Text style={{ color: colors.textMuted, fontSize: fs.xs }}>{t.status}</Text>
            </Card>
          </Pressable>
        ))
      )}

      <Text style={[styles.section, { color: colors.textMuted, fontSize: fs.xs }]}>Exams</Text>
      {dayExams.length === 0 ? (
        <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>No exams</Text>
      ) : (
        dayExams.map((e) => (
          <Pressable key={e.id} onPress={() => router.push('/exams')}>
            <Card style={styles.item}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: fs.md }}>{e.title}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>{e.location ?? 'Exam'}</Text>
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
  week: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, alignItems: 'center', paddingVertical: Spacing.sm, borderRadius: 12, borderWidth: 1, gap: 4 },
  section: { fontWeight: '700', textTransform: 'uppercase', marginTop: Spacing.sm },
  item: { gap: 4 },
});
