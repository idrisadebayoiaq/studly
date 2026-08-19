import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import {
  fetchAcademicAnnouncements,
  type AcademicAnnouncement,
} from '@/services/academic-announcements';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

const CATEGORY_LABELS = {
  general: 'Official update',
  urgent: 'Urgent',
  schedule_change: 'Schedule change',
  deadline: 'Deadline',
  event: 'Event',
} as const;

export default function AcademicAnnouncementsScreen() {
  const { colors, fontSize: fs } = useTheme();
  const router = useRouter();
  const announcements = useQuery({
    queryKey: ['academic-announcements'],
    queryFn: fetchAcademicAnnouncements,
  });

  if (announcements.isLoading) return <LoadingScreen />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={announcements.isRefetching}
          onRefresh={announcements.refetch}
          tintColor={colors.primary}
        />
      }>
      <View style={[styles.verifiedBanner, { backgroundColor: colors.surfaceSecondary }]}>
        <Ionicons name="shield-checkmark" size={22} color={colors.success} />
        <View style={styles.flex}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: fs.md }}>
            Verified official feed
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>
            Only authorized institution and course staff can publish here.
          </Text>
        </View>
      </View>

      {(announcements.data ?? []).map((item) => (
        <Pressable
          key={item.id}
          onPress={() =>
            router.push({
              pathname: '/academic-announcements/[id]',
              params: { id: item.id },
            })
          }>
          <Card style={styles.card}>
            <View style={styles.metaRow}>
              <View style={[styles.badge, { backgroundColor: colors.surfaceSecondary }]}>
                <Ionicons name="checkmark-circle" size={15} color={colors.success} />
                <Text style={{ color: colors.success, fontWeight: '800', fontSize: fs.xs }}>
                  OFFICIAL
                </Text>
              </View>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: fs.xs }}>
                {CATEGORY_LABELS[item.category]}
              </Text>
            </View>
            <Text style={[styles.title, { color: colors.text, fontSize: fs.md }]}>
              {item.title}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: fs.sm }} numberOfLines={3}>
              {item.body}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: fs.xs }}>
              {scopeLabel(item)} · {new Date(item.published_at).toLocaleString()}
            </Text>
          </Card>
        </Pressable>
      ))}

      {!announcements.data?.length ? (
        <Card>
          <Text style={{ color: colors.textMuted, textAlign: 'center' }}>
            No active official announcements for your academic scopes.
          </Text>
        </Card>
      ) : null}
    </ScrollView>
  );
}

function scopeLabel(item: AcademicAnnouncement) {
  if (item.scope_type === 'course') {
    const course = item.course_offerings?.academic_courses;
    return `${course?.code ?? 'Course'} · ${item.course_offerings?.section ?? ''}`.trim();
  }
  if (item.scope_type === 'programme') return item.programmes?.name ?? 'Programme';
  if (item.scope_type === 'department') return item.departments?.name ?? 'Department';
  if (item.scope_type === 'faculty') return item.faculties?.name ?? 'Faculty';
  return item.institutions?.name ?? 'Institution';
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  verifiedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  flex: { flex: 1 },
  card: { gap: Spacing.sm },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  title: { fontWeight: '800' },
});
