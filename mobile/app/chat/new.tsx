import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { getOrCreateDirectConversation } from '@/services/chat';
import { searchStudents } from '@/services/social';
import { Avatar } from '@/components/ui/Avatar';
import { Input } from '@/components/ui/Input';
import { FontSize, Spacing } from '@/constants/theme';
import type { Profile } from '@/types/database';

export default function NewMessageScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState<string | null>(null);

  const { data: students = [] } = useQuery({
    queryKey: ['search-students-chat', query, user?.id],
    queryFn: () => searchStudents(query, user!.id),
    enabled: !!user && query.length >= 2,
  });

  const startChat = async (otherId: string) => {
    if (!user) return;
    setLoading(otherId);
    try {
      const convId = await getOrCreateDirectConversation(user.id, otherId);
      router.replace(`/chat/${convId}`);
    } finally {
      setLoading(null);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.search}>
        <Input
          value={query}
          onChangeText={setQuery}
          placeholder="Search students..."
          autoCapitalize="none"
        />
      </View>
      <FlatList
        data={students}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textMuted }]}>
            {query.length < 2 ? 'Search for a student to message' : 'No students found'}
          </Text>
        }
        renderItem={({ item }: { item: Profile }) => (
          <Pressable
            style={[styles.row, { borderBottomColor: colors.border, opacity: loading === item.id ? 0.5 : 1 }]}
            onPress={() => startChat(item.id)}
            disabled={!!loading}>
            <Avatar uri={item.avatar_url} name={item.display_name} size={48} />
            <View style={styles.info}>
              <Text style={[styles.name, { color: colors.text }]}>{item.display_name}</Text>
              <Text style={[styles.meta, { color: colors.textMuted }]}>@{item.username}</Text>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  search: { padding: Spacing.md },
  list: { paddingHorizontal: Spacing.md },
  row: { flexDirection: 'row', gap: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1 },
  info: { justifyContent: 'center' },
  name: { fontSize: FontSize.md, fontWeight: '700' },
  meta: { fontSize: FontSize.sm },
  empty: { textAlign: 'center', marginTop: 40 },
});
