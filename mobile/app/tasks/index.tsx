import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchTasks, updateTask } from '@/services/academic';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';
import type { Task } from '@/types/academic';

function TaskCard({ task, onToggle, onOpen }: { task: Task; onToggle: () => void; onOpen: () => void }) {
  const { colors } = useTheme();
  const priorityColors = {
    low: colors.textMuted,
    medium: colors.primary,
    high: colors.warning,
    urgent: colors.error,
  };

  const overdue = Boolean(task.due_date && new Date(task.due_date).getTime() < Date.now() && task.status !== 'completed');
  return (
    <Pressable onPress={onOpen}>
      <Card style={styles.card}>
      <View style={styles.row}>
        <Pressable onPress={onToggle} hitSlop={10}>
        <View
          style={[
            styles.check,
            { borderColor: colors.border },
            task.status === 'completed' && { backgroundColor: colors.success, borderColor: colors.success },
          ]}>
          {task.status === 'completed' ? <Ionicons name="checkmark" size={16} color={colors.white} /> : null}
        </View>
        </Pressable>
        <View style={styles.info}>
          <Text
            style={[
              styles.title,
              { color: colors.text },
              task.status === 'completed' && { textDecorationLine: 'line-through', color: colors.textMuted },
            ]}>
            {task.title}
          </Text>
          {task.courses?.name ? <Text style={{ fontSize: FontSize.xs, color: colors.primary, marginTop: 2 }}>{task.courses.name}</Text> : null}
          {task.due_date ? (
            <Text style={{ fontSize: FontSize.xs, color: colors.textMuted, marginTop: 2 }}>
              Due{' '}
              {new Date(task.due_date).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          ) : null}
          {overdue ? <Text style={[styles.badge, { color: colors.error }]}>OVERDUE</Text> : null}
        </View>
        <View style={[styles.dot, { backgroundColor: priorityColors[task.priority] }]} />
      </View>
      </Card>
    </Pressable>
  );
}

export default function TasksScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: tasks = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['tasks', user?.id],
    queryFn: () => fetchTasks(user!.id),
    enabled: !!user,
  });

  const toggleMutation = useMutation({
    mutationFn: (task: Task) =>
      updateTask(task.id, user!.id, {
        status: task.status === 'completed' ? 'todo' : 'completed',
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tasks'] }),
  });

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.heading, { color: colors.text }]}>Tasks</Text>
        <Button title="Add" onPress={() => router.push('/tasks/create')} style={styles.addBtn} />
      </View>
      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="checkbox-outline" size={48} color={colors.textMuted} />
            <Text style={{ color: colors.textMuted }}>No tasks yet</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TaskCard
            task={item}
            onToggle={() => toggleMutation.mutate(item)}
            onOpen={() => router.push(`/tasks/${item.id}`)}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.md },
  heading: { fontSize: FontSize.xl, fontWeight: '800' },
  addBtn: { paddingHorizontal: Spacing.md, minHeight: 40 },
  list: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xl, gap: Spacing.sm },
  card: { marginBottom: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  check: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1 },
  title: { fontSize: FontSize.md, fontWeight: '600' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  badge: { fontSize: FontSize.xs, fontWeight: '800', marginTop: 3 },
  empty: { alignItems: 'center', paddingTop: 80, gap: Spacing.sm },
});
