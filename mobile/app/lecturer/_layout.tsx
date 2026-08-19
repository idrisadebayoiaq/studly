import { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useRoles } from '@/contexts/RoleContext';
import { useTheme } from '@/contexts/ThemeContext';

const LECTURER_ACCESS_ROLES = [
  'lecturer',
  'institution_admin',
  'department_admin',
  'faculty_admin',
];

export default function LecturerLayout() {
  const { colors } = useTheme();
  const { roles, affiliations, loading } = useRoles();
  const router = useRouter();
  const hasLecturerRole = roles.some((assignment) =>
    LECTURER_ACCESS_ROLES.includes(assignment.role)
  );
  const hasLecturerAffiliation = affiliations.some(
    (affiliation) =>
      affiliation.status === 'verified' &&
      (affiliation.affiliation_type === 'lecturer' || affiliation.affiliation_type === 'staff')
  );
  const allowed = hasLecturerRole || hasLecturerAffiliation;

  useEffect(() => {
    if (!loading && !allowed) router.replace('/(tabs)');
  }, [allowed, loading, router]);

  if (loading || !allowed) return <LoadingScreen />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}>
      <Stack.Screen name="index" options={{ title: 'Lecturer workspace' }} />
      <Stack.Screen name="[offeringId]" options={{ title: 'Assigned course' }} />
    </Stack>
  );
}
