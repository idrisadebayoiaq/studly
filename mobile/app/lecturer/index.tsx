import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useRoles } from '@/contexts/RoleContext';
import { useTheme } from '@/contexts/ThemeContext';
import { listMyManagedOfferings } from '@/services/course-platform';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';

export default function LecturerDashboardScreen() {
  const { colors, fontSize: fs } = useTheme();
  const { affiliations, roles } = useRoles();
  const router = useRouter();
  const offerings = useQuery({
    queryKey: ['lecturer-managed-offerings'],
    queryFn: listMyManagedOfferings,
  });

  const pendingVerification = affiliations.some(
    (affiliation) =>
      (affiliation.affiliation_type === 'lecturer' || affiliation.affiliation_type === 'staff') &&
      affiliation.status !== 'verified'
  );
  const verifiedLecturer = affiliations.some(
    (affiliation) =>
      affiliation.status === 'verified' &&
      (affiliation.affiliation_type === 'lecturer' || affiliation.affiliation_type === 'staff')
  );
  const lecturerRoles = roles.filter((assignment) => assignment.role === 'lecturer');

  if (offerings.isLoading) return <LoadingScreen />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text, fontSize: fs.xl }]}>
        Lecturer workspace
      </Text>
      <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>
        Manage only the course offerings you are verified to teach.
      </Text>

      {pendingVerification ? (
        <Card style={styles.card}>
          <Text style={[styles.subtitle, { color: colors.text }]}>Verification pending</Text>
          <Text style={{ color: colors.textSecondary }}>
            Your lecturer affiliation is awaiting review. Assigned courses appear here after
            verification and staff assignment.
          </Text>
          <Button
            title="Check academic access"
            onPress={() => router.push('/settings/academic-access')}
          />
        </Card>
      ) : null}

      {!verifiedLecturer && !lecturerRoles.length ? (
        <Card style={styles.card}>
          <Text style={[styles.subtitle, { color: colors.text }]}>Get verified</Text>
          <Text style={{ color: colors.textSecondary }}>
            Request a lecturer affiliation at your institution, then wait for an administrator to
            verify you and assign courses.
          </Text>
          <Button
            title="Request lecturer access"
            onPress={() => router.push('/settings/academic-access')}
          />
        </Card>
      ) : null}

      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Assigned courses</Text>
        {(offerings.data ?? []).map((offering) => (
          <Pressable
            key={offering.id}
            style={[styles.offeringRow, { borderBottomColor: colors.border }]}
            onPress={() =>
              router.push({
                pathname: '/lecturer/[offeringId]',
                params: { offeringId: offering.id },
              })
            }>
            <View style={styles.flex}>
              <Text style={[styles.offeringCode, { color: colors.text }]}>
                {offering.academic_courses.code}
              </Text>
              <Text style={{ color: colors.textSecondary }}>
                {offering.academic_courses.title}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: fs.xs }}>
                {offering.programmes?.name ?? 'Programme'} · {offering.section} ·{' '}
                {offering.status}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ))}
        {!offerings.data?.length ? (
          <Text style={{ color: colors.textMuted }}>
            No managed offerings yet. Once an administrator assigns you as lecturer or teaching
            assistant, those courses appear here.
          </Text>
        ) : null}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontWeight: '800' },
  subtitle: { fontSize: FontSize.md, fontWeight: '800' },
  card: { gap: Spacing.sm },
  offeringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  offeringCode: { fontWeight: '800', fontSize: FontSize.md },
  flex: { flex: 1, gap: 2 },
});
