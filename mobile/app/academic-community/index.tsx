import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { getMyAcademicSpaces } from '@/services/academic-community';
import type { AcademicSpace, AcademicSpaceScope } from '@/types/academic-community';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

const SCOPE_LABELS: Record<AcademicSpaceScope, string> = {
  institution: 'Institution',
  faculty: 'Faculty',
  department: 'Department',
  programme: 'Programme',
  course: 'Course',
};

export default function MyAcademicSpacesScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const spaces = useQuery({
    queryKey: ['academic-spaces'],
    queryFn: getMyAcademicSpaces,
  });

  if (spaces.isLoading) return <LoadingScreen />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.banner, { backgroundColor: colors.surfaceSecondary }]}>
        <Ionicons name="school" size={22} color={colors.primary} />
        <View style={styles.flex}>
          <Text style={[styles.bannerTitle, { color: colors.text }]}>Academic spaces</Text>
          <Text style={{ color: colors.textSecondary, fontSize: FontSize.sm }}>
            Course and programme communities scoped to your verified academic access.
          </Text>
        </View>
      </View>

      <FlatList
        data={spaces.data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={spaces.isRefetching}
            onRefresh={spaces.refetch}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={48} color={colors.textMuted} />
            <Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: Spacing.sm }}>
              You are not in any academic spaces yet. Join a course or programme space from the
              courses tab.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/academic-community/${item.id}`)}>
            <Card style={styles.card}>
              <View style={[styles.icon, { backgroundColor: colors.surfaceSecondary }]}>
                <Ionicons
                  name={item.is_official ? 'shield-checkmark' : 'chatbubbles-outline'}
                  size={22}
                  color={item.is_official ? colors.success : colors.primary}
                />
              </View>
              <View style={styles.cardBody}>
                <View style={styles.titleRow}>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {item.is_official ? (
                    <Text style={{ color: colors.success, fontSize: FontSize.xs, fontWeight: '800' }}>
                      OFFICIAL
                    </Text>
                  ) : null}
                </View>
                {item.description ? (
                  <Text style={{ color: colors.textSecondary, fontSize: FontSize.sm }} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : null}
                <Text style={{ color: colors.textMuted, fontSize: FontSize.xs, marginTop: 4 }}>
                  {SCOPE_LABELS[item.scope_type]}
                  {item.member_count != null ? ` · ${item.member_count} members` : ''}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Card>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    margin: Spacing.md,
    marginBottom: 0,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  bannerTitle: { fontSize: FontSize.md, fontWeight: '800' },
  flex: { flex: 1 },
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
  cardBody: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  name: { flex: 1, fontSize: FontSize.md, fontWeight: '800' },
  empty: { alignItems: 'center', paddingTop: 64, paddingHorizontal: Spacing.xl },
});
