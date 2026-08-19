import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useRoles } from '@/contexts/RoleContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchProfile } from '@/services/profiles';
import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

export default function AcademicProfileScreen() {
  const { user } = useAuth();
  const { roles, affiliations, activeRole } = useRoles();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const profile = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: () => fetchProfile(user!.id),
    enabled: Boolean(user),
  });

  if (profile.isLoading || !profile.data) return <LoadingScreen />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.md }]}>
      <View style={styles.header}>
        <Avatar
          uri={profile.data.avatar_url}
          name={profile.data.display_name}
          size={84}
        />
        <Text style={[styles.name, { color: colors.text }]}>
          {profile.data.display_name ?? profile.data.username ?? 'Studly member'}
        </Text>
        <Text style={[styles.email, { color: colors.textSecondary }]}>{user?.email}</Text>
        <View style={[styles.roleBadge, { backgroundColor: colors.surfaceSecondary }]}>
          <Ionicons name="school-outline" size={16} color={colors.primary} />
          <Text style={{ color: colors.primary, fontWeight: '800', textTransform: 'capitalize' }}>
            {activeRole?.role.replaceAll('_', ' ') ?? 'Academic access pending'}
          </Text>
        </View>
      </View>

      <Card style={styles.card}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Academic identity</Text>
        {affiliations.length ? (
          affiliations.map((affiliation) => (
            <View key={affiliation.id} style={[styles.row, { borderBottomColor: colors.border }]}>
              <View style={styles.flex}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>
                  {affiliation.institutions?.name ?? 'Institution'}
                </Text>
                <Text style={{ color: colors.textSecondary, textTransform: 'capitalize' }}>
                  {affiliation.affiliation_type}
        </Text>
              </View>
              <Text
                style={{
                  color: affiliation.status === 'verified' ? colors.success : colors.warning,
                  fontWeight: '700',
                  textTransform: 'capitalize',
                }}>
                {affiliation.status}
        </Text>
            </View>
          ))
        ) : (
          <Text style={{ color: colors.textSecondary }}>
            Add and verify an institution to unlock scoped academic features.
          </Text>
        )}
        <Pressable style={styles.link} onPress={() => router.push('/settings/academic-access')}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>Manage academic access</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.primary} />
          </Pressable>
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Active roles</Text>
        {roles.map((assignment) => (
          <View key={assignment.id} style={styles.roleRow}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.success} />
            <View style={styles.flex}>
              <Text style={[styles.rowTitle, { color: colors.text, textTransform: 'capitalize' }]}>
                {assignment.role.replaceAll('_', ' ')}
              </Text>
              <Text style={{ color: colors.textSecondary }}>
                {assignment.institutions?.name ?? 'Studly platform'}
              </Text>
            </View>
            </View>
          ))}
        {!roles.length ? <Text style={{ color: colors.textMuted }}>No verified role yet.</Text> : null}
      </Card>

      {roles.some((assignment) => assignment.role === 'lecturer') ||
      affiliations.some(
        (affiliation) =>
          affiliation.status === 'verified' &&
          (affiliation.affiliation_type === 'lecturer' || affiliation.affiliation_type === 'staff')
      ) ? (
        <Card style={styles.card}>
          <Pressable style={styles.link} onPress={() => router.push('/lecturer')}>
            <View style={styles.linkLabel}>
              <Ionicons name="easel-outline" size={20} color={colors.primary} />
              <Text style={[styles.rowTitle, { color: colors.text }]}>Lecturer workspace</Text>
        </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </Card>
      ) : null}

      <Card style={styles.card}>
        <Pressable style={styles.link} onPress={() => router.push('/academic-community')}>
          <View style={styles.linkLabel}>
            <Ionicons name="people-outline" size={20} color={colors.primary} />
            <Text style={[styles.rowTitle, { color: colors.text }]}>Academic community</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.link} onPress={() => router.push('/profile/edit')}>
          <View style={styles.linkLabel}>
            <Ionicons name="person-outline" size={20} color={colors.primary} />
            <Text style={[styles.rowTitle, { color: colors.text }]}>Edit profile</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.link} onPress={() => router.push('/results')}>
          <View style={styles.linkLabel}>
            <Ionicons name="stats-chart-outline" size={20} color={colors.primary} />
            <Text style={[styles.rowTitle, { color: colors.text }]}>Academic progress</Text>
      </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.link} onPress={() => router.push('/progress')}>
          <View style={styles.linkLabel}>
            <Ionicons name="ribbon-outline" size={20} color={colors.primary} />
            <Text style={[styles.rowTitle, { color: colors.text }]}>Study progress</Text>
    </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.link} onPress={() => router.push('/settings')}>
          <View style={styles.linkLabel}>
            <Ionicons name="settings-outline" size={20} color={colors.primary} />
            <Text style={[styles.rowTitle, { color: colors.text }]}>Settings</Text>
        </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  header: { alignItems: 'center', gap: Spacing.xs, paddingVertical: Spacing.md },
  name: { fontSize: FontSize.xl, fontWeight: '800', marginTop: Spacing.sm },
  email: { fontSize: FontSize.sm },
  roleBadge: {
    marginTop: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
  },
  card: { gap: Spacing.md },
  cardTitle: { fontSize: FontSize.lg, fontWeight: '800' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1 },
  rowTitle: { fontSize: FontSize.md, fontWeight: '700' },
  roleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  link: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  linkLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
