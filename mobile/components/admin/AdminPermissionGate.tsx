import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';
import { useAdmin } from '@/hooks/useAdmin';
import { Button } from '@/components/ui/Button';
import type { AdminPermission } from '@/types/admin';
import { Spacing } from '@/constants/theme';

type Props = {
  permission: AdminPermission;
  children: ReactNode;
};

export function AdminPermissionGate({ permission, children }: Props) {
  const { colors, fontSize: fs } = useTheme();
  const { can, loading } = useAdmin();
  const router = useRouter();

  if (loading) return null;

  if (!can(permission)) {
    return (
      <View style={[styles.denied, { backgroundColor: colors.background }]}>
        <Text style={[styles.text, { color: colors.text, fontSize: fs.md }]}>You don&apos;t have access to this section.</Text>
        <Text style={[styles.sub, { color: colors.textSecondary, fontSize: fs.sm }]}>
          Contact the super admin to request &quot;{permission}&quot; permission.
        </Text>
        <Button title="Back to dashboard" variant="secondary" onPress={() => router.replace('/admin')} style={{ marginTop: Spacing.md }} />
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  denied: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  text: { fontWeight: '700', textAlign: 'center' },
  sub: { textAlign: 'center', marginTop: Spacing.sm, lineHeight: 22 },
});
