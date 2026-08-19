import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useRoles } from '@/contexts/RoleContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Card } from '@/components/ui/Card';
import { FontSize, Radius, Spacing } from '@/constants/theme';

const ADMIN_ROLES = ['institution_admin', 'faculty_admin', 'department_admin'];

export default function AcademicAdminHomeScreen() {
  const { roles } = useRoles();
  const { colors } = useTheme();
  const router = useRouter();
  const assignments = roles.filter(
    (assignment) => ADMIN_ROLES.includes(assignment.role) && assignment.institution_id
  );
  const institutions = [...new Map(assignments.map((item) => [item.institution_id, item])).values()];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text }]}>Academic administration</Text>
      <Text style={{ color: colors.textSecondary }}>
        Every action is constrained to your verified institution, faculty, or department scope.
      </Text>

      {institutions.map((assignment) => (
        <Card key={assignment.institution_id} style={styles.card}>
          <View style={[styles.icon, { backgroundColor: colors.surfaceSecondary }]}>
            <Ionicons name="school" size={24} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.name, { color: colors.text }]}>
              {assignment.institutions?.name ?? 'Institution'}
            </Text>
            <Text style={{ color: colors.textSecondary, textTransform: 'capitalize' }}>
              {assignment.role.replaceAll('_', ' ')}
            </Text>
          </View>
          <Ionicons name="shield-checkmark" size={22} color={colors.success} />
        </Card>
      ))}

      {institutions.map((assignment) => (
        <View key={`tools-${assignment.institution_id}`} style={styles.tools}>
          <Pressable
            style={[styles.tool, { borderColor: colors.border }]}
            onPress={() =>
              router.push({
                pathname: '/academic-admin/[institutionId]',
                params: { institutionId: assignment.institution_id! },
              })
            }>
            <Ionicons name="git-network-outline" size={22} color={colors.primary} />
            <Text style={[styles.toolText, { color: colors.text }]}>Manage structure</Text>
          </Pressable>
          <Pressable
            style={[styles.tool, { borderColor: colors.border }]}
            onPress={() =>
              router.push({
                pathname: '/academic-admin/affiliations',
                params: { institutionId: assignment.institution_id! },
              })
            }>
            <Ionicons name="id-card-outline" size={22} color={colors.primary} />
            <Text style={[styles.toolText, { color: colors.text }]}>Review affiliations</Text>
          </Pressable>
          <Pressable
            style={[styles.tool, { borderColor: colors.border }]}
            onPress={() =>
              router.push({
                pathname: '/academic-admin/admins',
                params: { institutionId: assignment.institution_id! },
              })
            }>
            <Ionicons name="people-outline" size={22} color={colors.primary} />
            <Text style={[styles.toolText, { color: colors.text }]}>Scoped administrators</Text>
          </Pressable>
          <Pressable
            style={[styles.tool, { borderColor: colors.border }]}
            onPress={() =>
              router.push({
                pathname: '/academic-admin/courses',
                params: { institutionId: assignment.institution_id! },
              })
            }>
            <Ionicons name="library-outline" size={22} color={colors.primary} />
            <Text style={[styles.toolText, { color: colors.text }]}>Courses and offerings</Text>
          </Pressable>
          <Pressable
            style={[styles.tool, { borderColor: colors.border }]}
            onPress={() =>
              router.push({
                pathname: '/academic-admin/announcements',
                params: { institutionId: assignment.institution_id! },
              })
            }>
            <Ionicons name="megaphone-outline" size={22} color={colors.primary} />
            <Text style={[styles.toolText, { color: colors.text }]}>Official announcements</Text>
          </Pressable>
          <Pressable
            style={[styles.tool, { borderColor: colors.border }]}
            onPress={() =>
              router.push({
                pathname: '/academic-admin/results',
                params: { institutionId: assignment.institution_id! },
              })
            }>
            <Ionicons name="ribbon-outline" size={22} color={colors.primary} />
            <Text style={[styles.toolText, { color: colors.text }]}>Publish verified results</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl, gap: Spacing.md },
  title: { fontSize: FontSize.xxl, fontWeight: '800' },
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  icon: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  name: { fontSize: FontSize.lg, fontWeight: '800' },
  tools: { gap: Spacing.sm },
  tool: {
    minHeight: 54,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  toolText: { fontSize: FontSize.md, fontWeight: '700' },
});
