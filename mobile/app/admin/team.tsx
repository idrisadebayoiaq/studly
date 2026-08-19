import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useAdmin } from '@/hooks/useAdmin';
import {
  addAdminByEmail,
  fetchAdminTeam,
  removeAdmin,
  updateAdminPermissions,
} from '@/services/admin-team';
import {
  ADMIN_PERMISSION_LABELS,
  ALL_ADMIN_PERMISSIONS,
  type AdminPermission,
  type AdminPermissions,
  type AdminRole,
} from '@/types/admin';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { FontSize, Spacing } from '@/constants/theme';

const ROLES: AdminRole[] = ['admin', 'moderator'];

export default function AdminTeamScreen() {
  const { user } = useAuth();
  const { colors, fontSize: fs } = useTheme();
  const { isSuperAdmin } = useAdmin();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [email, setEmail] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('moderator');
  const [newPerms, setNewPerms] = useState<AdminPermissions>({
    moderation: true,
    reports: true,
  });

  const { data: team = [], refetch, isRefetching } = useQuery({
    queryKey: ['admin-team'],
    queryFn: fetchAdminTeam,
    enabled: isSuperAdmin,
  });

  const addMutation = useMutation({
    mutationFn: () => addAdminByEmail(user!.id, email, newRole, newPerms),
    onSuccess: () => {
      Alert.alert('Added', 'Admin access granted.');
      setEmail('');
      queryClient.invalidateQueries({ queryKey: ['admin-team'] });
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  if (!isSuperAdmin) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, padding: Spacing.xl }}>
        <Text style={{ color: colors.textSecondary, fontSize: fs.md, textAlign: 'center' }}>
          Only the super admin can manage the admin team.
        </Text>
        <Button title="Back" variant="secondary" onPress={() => router.back()} style={{ marginTop: Spacing.md }} />
      </View>
    );
  }

  const toggleNewPerm = (key: AdminPermission) => {
    setNewPerms((p) => ({ ...p, [key]: !p[key] }));
  };

  const toggleMemberPerm = async (memberId: string, userId: string, current: AdminPermissions, key: AdminPermission) => {
    const next = { ...current, [key]: !current[key] };
    try {
      await updateAdminPermissions(user!.id, memberId, next);
      queryClient.invalidateQueries({ queryKey: ['admin-team'] });
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed');
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}>
        <Card style={styles.section}>
          <Text style={[styles.title, { color: colors.text, fontSize: fs.lg }]}>Add admin</Text>
          <Text style={[styles.hint, { color: colors.textSecondary, fontSize: fs.sm }]}>
            Grant partial access — choose exactly what they can do. Only you (super admin) have full access.
          </Text>
          <Input label="User email" value={email} onChangeText={setEmail} placeholder="student@school.edu" autoCapitalize="none" keyboardType="email-address" />
          <Text style={[styles.label, { color: colors.textMuted, fontSize: fs.xs }]}>Role</Text>
          <View style={styles.roleRow}>
            {ROLES.map((r) => (
              <Button key={r} title={r} variant={newRole === r ? 'primary' : 'secondary'} onPress={() => setNewRole(r)} style={styles.roleBtn} />
            ))}
          </View>
          <Text style={[styles.label, { color: colors.textMuted, fontSize: fs.xs }]}>Permissions</Text>
          {ALL_ADMIN_PERMISSIONS.map((key) => (
            <View key={key} style={styles.permRow}>
              <Text style={[styles.permLabel, { color: colors.text, fontSize: fs.sm }]}>{ADMIN_PERMISSION_LABELS[key]}</Text>
              <Switch value={!!newPerms[key]} onValueChange={() => toggleNewPerm(key)} trackColor={{ true: colors.primary }} />
            </View>
          ))}
          <Button title="Add admin" onPress={() => addMutation.mutate()} loading={addMutation.isPending} />
        </Card>

        <Text style={[styles.sectionTitle, { color: colors.textMuted, fontSize: fs.xs }]}>Current admins ({team.length})</Text>
        {team.map((member) => (
          <Card key={member.id} style={styles.member}>
            <View style={styles.memberHeader}>
              <Avatar uri={member.profiles?.avatar_url} name={member.profiles?.display_name} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.memberName, { color: colors.text, fontSize: fs.md }]}>
                  {member.profiles?.display_name ?? 'Admin'}
                </Text>
                <Text style={[styles.memberRole, { color: colors.textMuted, fontSize: fs.xs }]}>
                  {member.role.replace('_', ' ')}
                </Text>
              </View>
              {member.role !== 'super_admin' ? (
                <Button
                  title="Remove"
                  variant="danger"
                  onPress={() =>
                    Alert.alert('Remove admin', 'Revoke all admin access for this user?', [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Remove',
                        style: 'destructive',
                        onPress: () =>
                          removeAdmin(user!.id, member.id, member.user_id).then(() =>
                            queryClient.invalidateQueries({ queryKey: ['admin-team'] })
                          ),
                      },
                    ])
                  }
                />
              ) : (
                <Text style={[styles.superBadge, { color: colors.primary, fontSize: fs.xs }]}>Super admin</Text>
              )}
            </View>
            {member.role !== 'super_admin' ? (
              ALL_ADMIN_PERMISSIONS.map((key) => (
                <View key={key} style={styles.permRow}>
                  <Text style={[styles.permLabel, { color: colors.textSecondary, fontSize: fs.xs }]}>
                    {ADMIN_PERMISSION_LABELS[key]}
                  </Text>
                  <Switch
                    value={!!member.permissions?.[key]}
                    onValueChange={() => toggleMemberPerm(member.id, member.user_id, member.permissions ?? {}, key)}
                    trackColor={{ true: colors.primary }}
                  />
                </View>
              ))
            ) : null}
          </Card>
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  section: { gap: Spacing.sm },
  title: { fontWeight: '800' },
  hint: { lineHeight: 22 },
  label: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: Spacing.sm },
  roleRow: { flexDirection: 'row', gap: Spacing.sm },
  roleBtn: { flex: 1 },
  permRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  permLabel: { flex: 1, paddingRight: Spacing.sm },
  sectionTitle: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  member: { gap: Spacing.xs },
  memberHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.sm },
  memberName: { fontWeight: '700' },
  memberRole: { textTransform: 'capitalize' },
  superBadge: { fontWeight: '700' },
});
