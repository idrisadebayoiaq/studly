import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { deleteTimetableEntry, cancelOccurrence, fetchActiveTimetable, fetchTimetableEntries, formatTime } from '@/services/timetable';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { DAY_NAMES } from '@/types/timetable';
import { FontSize, Spacing } from '@/constants/theme';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

export default function TimetableIndexScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [view, setView] = useState<'today' | 'week'>('today');

  const { data: timetable, isLoading } = useQuery({
    queryKey: ['timetable', user?.id],
    queryFn: () => fetchActiveTimetable(user!.id),
    enabled: !!user,
  });

  const { data: entries = [] } = useQuery({
    queryKey: ['timetable-entries', timetable?.id],
    queryFn: () => fetchTimetableEntries(timetable!.id),
    enabled: !!timetable?.id,
  });

  if (isLoading) return <LoadingScreen />;

  if (!timetable) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.textMuted }}>No active timetable</Text>
        <Button title="Add Timetable" onPress={() => router.push('/timetable/method')} />
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.list}
      data={DAY_NAMES.map((day, i) => ({ day, items: entries.filter((e) => e.day_of_week === i) }))
        .filter((group, index) => group.items.length > 0 && (view === 'week' || index === new Date().getDay()))}
      keyExtractor={(item) => item.day}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={[styles.semester, { color: colors.textSecondary }]}>
            {timetable.semester_start} → {timetable.semester_end}
          </Text>
          <View style={styles.viewRow}>
            <Button
              title="Today"
              onPress={() => setView('today')}
              variant={view === 'today' ? 'primary' : 'secondary'}
              style={styles.viewButton}
            />
            <Button
              title="Week"
              onPress={() => setView('week')}
              variant={view === 'week' ? 'primary' : 'secondary'}
              style={styles.viewButton}
            />
            <Button
              title="Calendar"
              onPress={() => router.push('/calendar')}
              variant="secondary"
              style={styles.viewButton}
            />
          </View>
          <Button title="Replace Timetable" onPress={() => router.push('/timetable/method')} variant="outline" />
        </View>
      }
      ListEmptyComponent={
        <Card>
          <Text style={{ color: colors.textMuted, textAlign: 'center' }}>
            No classes scheduled for today.
          </Text>
        </Card>
      }
      renderItem={({ item }) => (
        <View style={styles.dayGroup}>
          <Text style={[styles.dayTitle, { color: colors.primary }]}>{item.day.toUpperCase()}</Text>
          {item.items.map((e) => (
            <Card key={e.id} style={styles.entry}>
              <Text style={[styles.time, { color: colors.text }]}>
                {formatTime(e.start_time)} – {formatTime(e.end_time)}
              </Text>
              <Text style={[styles.subject, { color: colors.text }]}>{e.subject}</Text>
              {e.room ? <Text style={{ color: colors.textMuted }}>{e.room}</Text> : null}
              <Pressable
                onPress={() =>
                  Alert.alert('Class options', e.subject, [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Skip next occurrence',
                      onPress: async () => {
                        const today = new Date();
                        const target = new Date(today);
                        const diff = (e.day_of_week - today.getDay() + 7) % 7;
                        target.setDate(today.getDate() + (diff === 0 ? 7 : diff));
                        const ymd = target.toISOString().slice(0, 10);
                        await cancelOccurrence(e.id, ymd);
                        Alert.alert('Skipped', `Cancelled class on ${ymd}`);
                      },
                    },
                    {
                      text: 'Delete series',
                      style: 'destructive',
                      onPress: async () => {
                        await deleteTimetableEntry(e.id);
                        queryClient.invalidateQueries({ queryKey: ['timetable-entries'] });
                      },
                    },
                  ])
                }>
                <Text style={{ color: colors.error, fontSize: FontSize.sm, marginTop: 4 }}>Manage</Text>
              </Pressable>
            </Card>
          ))}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: Spacing.md, paddingBottom: Spacing.xl },
  header: { gap: Spacing.sm, marginBottom: Spacing.lg },
  viewRow: { flexDirection: 'row', gap: Spacing.sm },
  viewButton: { flex: 1, paddingHorizontal: Spacing.xs },
  semester: { fontSize: FontSize.sm },
  dayGroup: { marginBottom: Spacing.lg, gap: Spacing.sm },
  dayTitle: { fontSize: FontSize.sm, fontWeight: '700', letterSpacing: 1 },
  entry: { gap: 2, marginBottom: Spacing.xs },
  time: { fontSize: FontSize.sm, fontWeight: '600' },
  subject: { fontSize: FontSize.md, fontWeight: '700' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
});
