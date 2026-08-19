import { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useRoles } from '@/contexts/RoleContext';
import { useTheme } from '@/contexts/ThemeContext';

const ADMIN_ROLES = ['institution_admin', 'faculty_admin', 'department_admin'];

export default function AcademicAdminLayout() {
  const { colors } = useTheme();
  const { roles, loading } = useRoles();
  const router = useRouter();
  const allowed = roles.some((assignment) => ADMIN_ROLES.includes(assignment.role));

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
      <Stack.Screen name="index" options={{ title: 'Academic Administration' }} />
      <Stack.Screen name="[institutionId]" options={{ title: 'Institution Structure' }} />
      <Stack.Screen name="admins" options={{ title: 'Scoped Administrators' }} />
      <Stack.Screen name="affiliations" options={{ title: 'Affiliation Reviews' }} />
      <Stack.Screen name="courses" options={{ title: 'Courses and Offerings' }} />
      <Stack.Screen name="course/[offeringId]" options={{ title: 'Manage Course' }} />
      <Stack.Screen name="announcements" options={{ title: 'Official Announcements' }} />
      <Stack.Screen name="results" options={{ title: 'Verified Academic Results' }} />
    </Stack>
  );
}
