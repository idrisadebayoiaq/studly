import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { FontSize, Spacing } from '@/constants/theme';

type Props = {
  accountStatus: string;
  banReason?: string | null;
  bannedUntil?: string | null;
};

export function SuspendedOverlay({ accountStatus, banReason, bannedUntil }: Props) {
  const { colors } = useTheme();
  const { signOut } = useAuth();
  const router = useRouter();

  return (
    <View style={[styles.overlay, { backgroundColor: colors.background }]}>
      <View style={[styles.iconWrap, { backgroundColor: colors.primaryMuted }]}>
        <Ionicons name="lock-closed" size={48} color={colors.primary} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>
        Account {accountStatus === 'restricted' ? 'restricted' : 'suspended'}
      </Text>
      <Text style={[styles.sub, { color: colors.textSecondary }]}>
        {banReason ?? 'Your account access has been limited by an admin.'}
      </Text>
      {bannedUntil ? (
        <Text style={[styles.until, { color: colors.textMuted }]}>
          Until {new Date(bannedUntil).toLocaleString()}
        </Text>
      ) : null}
      <Button title="Submit an appeal" onPress={() => router.push('/settings/appeal')} style={styles.btn} />
      <Button title="Sign out" variant="secondary" onPress={() => signOut()} />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    zIndex: 9998,
    elevation: 9998,
  },
  iconWrap: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.lg },
  title: { fontSize: FontSize.xxl, fontWeight: '800', textAlign: 'center' },
  sub: { fontSize: FontSize.md, marginTop: Spacing.sm, textAlign: 'center', lineHeight: 22 },
  until: { fontSize: FontSize.sm, marginTop: Spacing.sm },
  btn: { marginTop: Spacing.xl, alignSelf: 'stretch' },
});
