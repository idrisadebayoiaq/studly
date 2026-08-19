import { FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchConversations } from '@/services/chat';
import { ConversationRow } from '@/components/chat/ConversationRow';

import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

type Filter = 'all' | 'unread' | 'groups';

export default function ChatScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const { data: conversations = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['conversations', user?.id],
    queryFn: () => fetchConversations(user!.id),
    enabled: !!user,
    refetchInterval: 20000,
  });

  const filtered = useMemo(() => {
    let list = conversations.filter((c) => !c.is_archived);
    if (filter === 'unread') list = list.filter((c) => c.unread_count > 0);
    if (filter === 'groups') list = list.filter((c) => c.type === 'group');
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((c) => c.display_name.toLowerCase().includes(q));
    }
    return list;
  }, [conversations, filter, search]);

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={[styles.header, styles.responsiveColumn]}>
        <Text style={[styles.title, { color: colors.text }]}>Messages</Text>
        <View style={styles.actions}>
          <Pressable
            onPress={() => router.push('/chat/group/create')}
            style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="people-outline" size={20} color={colors.primary} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/chat/new')}
            style={[styles.iconBtn, { backgroundColor: colors.primary }]}>
            <Ionicons name="create-outline" size={20} color={colors.white} />
          </Pressable>
        </View>
      </View>

      <View style={[styles.searchWrap, styles.responsiveColumn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search conversations"
          placeholderTextColor={colors.textMuted}
          style={{ flex: 1, color: colors.text, fontSize: FontSize.md }}
        />
      </View>

      <View style={[styles.filters, styles.responsiveColumn]}>
        {(['all', 'unread', 'groups'] as Filter[]).map((f) => (
          <Pressable
            key={f}
            onPress={() => setFilter(f)}
            style={[
              styles.chip,
              {
                backgroundColor: filter === f ? colors.primary : colors.surface,
                borderColor: colors.border,
              },
            ]}>
            <Text style={{ color: filter === f ? colors.white : colors.text, fontWeight: '700', fontSize: FontSize.xs }}>
              {f === 'all' ? 'All' : f === 'unread' ? 'Unread' : 'Groups'}
            </Text>
          </Pressable>
        ))}
      </View>

      <FlatList
        style={styles.responsiveColumn}
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        ListHeaderComponent={null}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="chatbubbles-outline" size={48} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No conversations yet</Text>
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>Start a chat with another student</Text>
            <Pressable onPress={() => router.push('/chat/new')} style={[styles.cta, { backgroundColor: colors.primary }]}>
              <Text style={{ color: colors.white, fontWeight: '700' }}>New Message</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => <ConversationRow conversation={item} currentUserId={user?.id} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  responsiveColumn: { width: '94%', maxWidth: 900, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: 0,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  filters: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  list: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xl },
  empty: { alignItems: 'center', paddingTop: 40, gap: Spacing.sm },
  emptyTitle: { fontSize: FontSize.lg, fontWeight: '700' },
  emptyText: { fontSize: FontSize.sm },
  cta: { marginTop: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: 20 },
});
