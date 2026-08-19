import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchAllAnnouncements } from '@/services/announcements';
import { AdminPermissionGate } from '@/components/admin/AdminPermissionGate';
import { ANNOUNCEMENT_CATEGORY_LABELS } from '@/types/announcements';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FontSize, Spacing } from '@/constants/theme';

export default function AdminAnnouncementsScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const { data: announcements = [], refetch, isRefetching } = useQuery({
    queryKey: ['admin-announcements'],
    queryFn: fetchAllAnnouncements,
  });

  return (
    <AdminPermissionGate permission="announcements">
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
      <Button title="Create announcement" onPress={() => router.push('/admin/announcements/create' as never)} />

      {announcements.length === 0 ? (
        <Card>
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            No announcements yet. Ask users about new features, app problems, or improvements.
          </Text>
        </Card>
      ) : (
        announcements.map((item) => (
          <Pressable key={item.id} onPress={() => router.push(`/admin/announcements/${item.id}` as never)}>
            <Card style={styles.item}>
              <View style={styles.row}>
                <View style={[styles.pill, { backgroundColor: colors.primaryMuted }]}>
                  <Text style={[styles.pillText, { color: colors.primary }]}>{item.status}</Text>
                </View>
                <Text style={[styles.category, { color: colors.textMuted }]}>
                  {ANNOUNCEMENT_CATEGORY_LABELS[item.category]}
                </Text>
              </View>
              <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]} numberOfLines={2}>
                {item.body}
              </Text>
              <View style={styles.footer}>
                <Text style={[styles.meta, { color: colors.textMuted }]}>
                  {new Date(item.created_at).toLocaleDateString()}
                </Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </View>
            </Card>
          </Pressable>
        ))
      )}
    </ScrollView>
    </AdminPermissionGate>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  empty: { fontSize: FontSize.sm, textAlign: 'center', lineHeight: 22 },
  item: { gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  pill: { paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: 999 },
  pillText: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  category: { fontSize: FontSize.xs },
  title: { fontSize: FontSize.md, fontWeight: '700' },
  body: { fontSize: FontSize.sm, lineHeight: 20 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  meta: { fontSize: FontSize.xs },
});
