import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { discoverCommunities } from '@/services/communities';
import { fetchProfile } from '@/services/profiles';
import { Avatar } from '@/components/ui/Avatar';
import { Input } from '@/components/ui/Input';
import { FontSize, Spacing } from '@/constants/theme';
import type { Community } from '@/types/database';

type Filter = 'all' | 'my_school' | 'cross_school';

export default function DiscoverCommunitiesScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: () => fetchProfile(user!.id),
    enabled: !!user,
  });

  const { data: communities = [] } = useQuery({
    queryKey: ['discover-communities', query, filter, profile?.school_id],
    queryFn: () =>
      discoverCommunities({
        query: query.length >= 2 ? query : undefined,
        schoolId: filter === 'my_school' ? profile?.school_id ?? undefined : undefined,
      }),
    enabled: !!user,
  });

  const filtered =
    filter === 'cross_school'
      ? communities.filter((c) => !c.school_id || c.school_id !== profile?.school_id)
      : communities;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.search}>
        <Input value={query} onChangeText={setQuery} placeholder="Search communities..." />
      </View>
      <View style={styles.filters}>
        {([
          ['all', 'All'],
          ['my_school', 'My School'],
          ['cross_school', 'Cross-school'],
        ] as [Filter, string][]).map(([id, label]) => (
          <Pressable
            key={id}
            onPress={() => setFilter(id)}
            style={[styles.chip, { backgroundColor: filter === id ? colors.primaryMuted : colors.surface }]}>
            <Text style={{ color: filter === id ? colors.primary : colors.textSecondary, fontWeight: '600', fontSize: FontSize.sm }}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={[styles.empty, { color: colors.textMuted }]}>No communities found</Text>}
        renderItem={({ item }: { item: Community }) => (
          <Pressable style={[styles.row, { borderBottomColor: colors.border }]} onPress={() => router.push(`/community/${item.id}`)}>
            <Avatar uri={item.avatar_url} name={item.name} size={48} />
            <View style={styles.info}>
              <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                {item.schools?.name ?? 'Cross-school'} · {item.member_count} members · {item.join_policy}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  search: { padding: Spacing.md },
  filters: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.md, marginBottom: Spacing.sm },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: 20 },
  list: { paddingHorizontal: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1 },
  info: { flex: 1 },
  name: { fontSize: FontSize.md, fontWeight: '700' },
  meta: { fontSize: FontSize.xs, marginTop: 2 },
  empty: { textAlign: 'center', marginTop: 40 },
});
