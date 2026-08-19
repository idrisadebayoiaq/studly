import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchGoals } from '@/services/academic';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';

export default function GoalsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const { data: goals = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['goals', user?.id],
    queryFn: () => fetchGoals(user!.id),
    enabled: !!user,
  });

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.heading, { color: colors.text }]}>Goals</Text>
        <Button title="Add" onPress={() => router.push('/goals/create')} style={styles.addBtn} />
      </View>
      <FlatList
        data={goals}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={{ textAlign: 'center', color: colors.textMuted, marginTop: 80 }}>No goals yet</Text>}
        renderItem={({ item }) => {
          const pct = item.target_value ? Math.min(100, Math.round((item.current_value / item.target_value) * 100)) : 0;
          return (
            <Card style={styles.card}>
              <Text style={{ fontSize: FontSize.md, fontWeight: '700', color: colors.text }}>{item.title}</Text>
              <View style={[styles.barBg, { backgroundColor: colors.surfaceSecondary }]}>
                <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: colors.primary }]} />
              </View>
              <Text style={{ fontSize: FontSize.xs, color: colors.textMuted }}>
                {item.current_value}
                {item.unit ? ` ${item.unit}` : ''} / {item.target_value ?? '—'} ({pct}%)
              </Text>
            </Card>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.md },
  heading: { fontSize: FontSize.xl, fontWeight: '800' },
  addBtn: { paddingHorizontal: Spacing.md, minHeight: 40 },
  list: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xl },
  card: { marginBottom: Spacing.sm, gap: Spacing.sm },
  barBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
});
