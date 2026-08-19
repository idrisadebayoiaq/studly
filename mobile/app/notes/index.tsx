import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchNotes } from '@/services/academic';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';

export default function NotesScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const { data: notes = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['notes', user?.id],
    queryFn: () => fetchNotes(user!.id),
    enabled: !!user,
  });

  if (isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.heading, { color: colors.text }]}>Notes</Text>
        <Button title="Add" onPress={() => router.push('/notes/create')} style={styles.addBtn} />
      </View>
      <FlatList
        data={notes}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={{ textAlign: 'center', color: colors.textMuted, marginTop: 80 }}>No notes yet</Text>}
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <View style={styles.row}>
              {item.is_pinned ? <Ionicons name="pin" size={14} color={colors.primary} /> : null}
              <Text style={{ fontSize: FontSize.md, fontWeight: '700', color: colors.text }}>{item.title}</Text>
            </View>
            {item.content ? (
              <Text style={{ fontSize: FontSize.sm, color: colors.textMuted, marginTop: 4 }} numberOfLines={2}>
                {item.content}
              </Text>
            ) : null}
          </Card>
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
  list: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xl },
  card: { marginBottom: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
