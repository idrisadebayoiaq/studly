import { Pressable, RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchActiveAnnouncements } from '@/services/announcements';
import { ANNOUNCEMENT_CATEGORY_LABELS } from '@/types/announcements';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

export default function AnnouncementsScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const { data: announcements = [], refetch, isRefetching } = useQuery({
    queryKey: ['announcements-active'],
    queryFn: fetchActiveAnnouncements,
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
      {announcements.length === 0 ? (
        <Card>
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            No active announcements right now. Check back later!
          </Text>
        </Card>
      ) : (
        announcements.map((item) => (
          <Pressable key={item.id} onPress={() => router.push(`/announcements/${item.id}` as never)}>
            <Card style={styles.item}>
              <Text style={[styles.category, { color: colors.primary }]}>
                {ANNOUNCEMENT_CATEGORY_LABELS[item.category]}
              </Text>
              <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
              <Text style={[styles.body, { color: colors.textSecondary }]} numberOfLines={2}>
                {item.body}
              </Text>
              {item.allow_replies ? (
                <Text style={[styles.replyHint, { color: colors.primary }]}>Tap to read & share your thoughts →</Text>
              ) : null}
            </Card>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  empty: { fontSize: FontSize.sm, textAlign: 'center', lineHeight: 22 },
  item: { gap: Spacing.sm },
  category: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  title: { fontSize: FontSize.md, fontWeight: '700' },
  body: { fontSize: FontSize.sm, lineHeight: 20 },
  replyHint: { fontSize: FontSize.xs, fontWeight: '600', marginTop: 4 },
});
