import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { searchDirectoryProfiles } from '@/services/directory';
import { fetchInstitutionHierarchy, grantScopedAdminRole } from '@/services/hierarchy';
import type { Profile } from '@/types/database';
import { FontSize, Radius, Spacing } from '@/constants/theme';

type ScopedRole = 'faculty_admin' | 'department_admin';

export default function ScopedAdminsScreen() {
  const { institutionId } = useLocalSearchParams<{ institutionId: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);
  const [role, setRole] = useState<ScopedRole>('faculty_admin');
  const [facultyId, setFacultyId] = useState<string | null>(null);
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const results = useQuery({
    queryKey: ['directory-admin-search', search],
    queryFn: () => searchDirectoryProfiles(search, user?.id),
    enabled: search.trim().length >= 2,
  });
  const hierarchy = useQuery({
    queryKey: ['institution-hierarchy', institutionId],
    queryFn: () => fetchInstitutionHierarchy(institutionId),
    enabled: Boolean(institutionId),
  });
  const departments =
    hierarchy.data?.departments.filter((item) => !facultyId || item.faculty_id === facultyId) ?? [];

  const grant = async () => {
    if (!selectedUser || !facultyId || (role === 'department_admin' && !departmentId)) {
      Alert.alert('Complete the scope', 'Choose a user and the required faculty/department.');
      return;
    }
    setSaving(true);
    try {
      await grantScopedAdminRole({
        userId: selectedUser.id,
        role,
        institutionId,
        facultyId,
        departmentId: role === 'department_admin' ? departmentId! : undefined,
      });
      Alert.alert('Role granted', 'The server-authoritative assignment is active.');
      setSelectedUser(null);
      setSearch('');
    } catch (error) {
      Alert.alert('Could not grant role', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>Scoped administrators</Text>
      <Text style={{ color: colors.textSecondary }}>
        Faculty and department administrators cannot operate outside their assigned scope.
      </Text>

      <Card style={styles.card}>
        <Input label="Find a Studly member" value={search} onChangeText={setSearch} placeholder="Name or username" />
        {results.data?.map((profile) => (
          <Pressable
            key={profile.id}
            onPress={() => setSelectedUser(profile)}
            style={[
              styles.option,
              {
                borderColor: selectedUser?.id === profile.id ? colors.primary : colors.border,
                backgroundColor: colors.surfaceSecondary,
              },
            ]}>
            <Text style={{ color: colors.text, fontWeight: '700' }}>
              {profile.display_name ?? profile.username ?? 'Studly member'}
            </Text>
          </Pressable>
        ))}

        <Text style={[styles.label, { color: colors.textSecondary }]}>Role</Text>
        <ViewChoices
          items={[
            { id: 'faculty_admin', label: 'Faculty admin' },
            { id: 'department_admin', label: 'Department admin' },
          ]}
          selected={role}
          onSelect={(id) => {
            setRole(id as ScopedRole);
            setDepartmentId(null);
          }}
          colors={colors}
        />

        <Text style={[styles.label, { color: colors.textSecondary }]}>Faculty scope</Text>
        <ViewChoices
          items={(hierarchy.data?.faculties ?? []).map((item) => ({ id: item.id, label: item.name }))}
          selected={facultyId}
          onSelect={(id) => {
            setFacultyId(id);
            setDepartmentId(null);
          }}
          colors={colors}
        />

        {role === 'department_admin' ? (
          <>
            <Text style={[styles.label, { color: colors.textSecondary }]}>Department scope</Text>
            <ViewChoices
              items={departments.map((item) => ({ id: item.id, label: item.name }))}
              selected={departmentId}
              onSelect={setDepartmentId}
              colors={colors}
            />
          </>
        ) : null}
        <Button title="Grant scoped role" onPress={grant} loading={saving} />
      </Card>
    </ScrollView>
  );
}

function ViewChoices({
  items,
  selected,
  onSelect,
  colors,
}: {
  items: { id: string; label: string }[];
  selected: string | null;
  onSelect: (id: string) => void;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choices}>
      {items.map((item) => (
        <Pressable
          key={item.id}
          onPress={() => onSelect(item.id)}
          style={[
            styles.chip,
            {
              backgroundColor: selected === item.id ? colors.primary : colors.surfaceSecondary,
              borderColor: selected === item.id ? colors.primary : colors.border,
            },
          ]}>
          <Text style={{ color: selected === item.id ? colors.white : colors.text, fontWeight: '700' }}>
            {item.label}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  card: { gap: Spacing.md },
  option: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md },
  label: { fontSize: FontSize.sm, fontWeight: '700' },
  choices: { gap: Spacing.sm },
  chip: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
});
