import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  fetchCourseCatalog,
  fetchMyCourseEnrollments,
  type CourseOfferingSummary,
} from '@/services/course-platform';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

export default function CoursesScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [view, setView] = useState<'mine' | 'catalog'>('mine');

  const catalog = useQuery({
    queryKey: ['course-catalog', user?.id],
    queryFn: fetchCourseCatalog,
    enabled: Boolean(user),
  });
  const enrollments = useQuery({
    queryKey: ['my-course-enrollments', user?.id],
    queryFn: () => fetchMyCourseEnrollments(user!.id),
    enabled: Boolean(user),
  });

  const enrollmentByOffering = useMemo(
    () =>
      new Map(
        (enrollments.data ?? []).map((enrollment) => [
          enrollment.course_offering_id,
          enrollment,
        ])
      ),
    [enrollments.data]
  );
  const myOfferings = (enrollments.data ?? [])
    .map((enrollment) => enrollment.course_offerings)
    .filter((offering): offering is CourseOfferingSummary => Boolean(offering));
  const data = view === 'mine' ? myOfferings : (catalog.data ?? []);
  const loading = catalog.isLoading || enrollments.isLoading;

  if (loading) return <LoadingScreen />;

  const refresh = async () => {
    await Promise.all([catalog.refetch(), enrollments.refetch()]);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.heading, { color: colors.text }]}>Courses</Text>
          <Text style={{ color: colors.textSecondary }}>
            Verified offerings for your programme and level
          </Text>
        </View>
        <Button
          title="Join code"
          variant="secondary"
          onPress={() => router.push('/courses/join')}
          style={styles.joinButton}
        />
      </View>

      <View style={styles.tabs}>
        <Tab
          label={`My Courses (${myOfferings.length})`}
          active={view === 'mine'}
          onPress={() => setView('mine')}
          colors={colors}
        />
        <Tab
          label="Catalog"
          active={view === 'catalog'}
          onPress={() => setView('catalog')}
          colors={colors}
        />
      </View>

      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            refreshing={catalog.isRefetching || enrollments.isRefetching}
            onRefresh={refresh}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="library-outline" size={48} color={colors.textMuted} />
            <Text style={{ color: colors.textMuted, marginTop: Spacing.sm, textAlign: 'center' }}>
              {view === 'mine'
                ? 'You have not enrolled in any official course offering yet.'
                : 'No course offerings match your verified programme and level.'}
            </Text>
            {view === 'mine' ? (
              <Button title="Browse catalog" onPress={() => setView('catalog')} />
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const enrollment = enrollmentByOffering.get(item.id);
          return (
            <Pressable onPress={() => router.push(`/courses/${item.id}`)}>
              <Card style={styles.card}>
                <View style={[styles.icon, { backgroundColor: colors.surfaceSecondary }]}>
                  <Ionicons name="book-outline" size={22} color={colors.primary} />
                </View>
                <View style={styles.cardBody}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.code, { color: colors.primary }]}>
                      {item.academic_courses.code}
                    </Text>
                    {enrollment ? (
                      <Text
                        style={[
                          styles.status,
                          {
                            color:
                              enrollment.status === 'enrolled'
                                ? colors.success
                                : colors.warning,
                          },
                        ]}>
                        {enrollment.status}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={{ fontSize: FontSize.md, fontWeight: '700', color: colors.text }}>
                    {item.academic_courses.title}
                  </Text>
                  <Text style={{ fontSize: FontSize.xs, color: colors.textMuted, marginTop: 3 }}>
                    {item.programmes?.name ?? 'Programme'} · {item.levels?.name ?? 'Level'}
                    {item.section ? ` · ${item.section}` : ''}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Card>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

function Tab({
  label,
  active,
  onPress,
  colors,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.tab,
        {
          backgroundColor: active ? colors.primary : colors.surface,
          borderColor: active ? colors.primary : colors.border,
        },
      ]}>
      <Text style={{ color: active ? colors.white : colors.text, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
  },
  heading: { fontSize: FontSize.xl, fontWeight: '800' },
  joinButton: { paddingHorizontal: Spacing.md, minHeight: 42 },
  tabs: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.md },
  tab: {
    flex: 1,
    minHeight: 42,
    borderWidth: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { padding: Spacing.md, paddingBottom: Spacing.xl },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    gap: Spacing.md,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  code: { fontSize: FontSize.sm, fontWeight: '800' },
  status: { fontSize: FontSize.xs, fontWeight: '800', textTransform: 'capitalize' },
  empty: { alignItems: 'center', paddingTop: 64, paddingHorizontal: Spacing.xl, gap: Spacing.md },
});
