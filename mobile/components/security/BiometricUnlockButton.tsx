import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { FontSize, Spacing } from '@/constants/theme';

type Props = {
  label?: string;
  onPress: () => void;
  subtitle?: string;
  actionLabel?: string;
};

export function BiometricUnlockButton({ label = 'Fingerprint', onPress, subtitle, actionLabel = 'Unlock' }: Props) {
  const { colors } = useTheme();

  return (
    <Pressable onPress={onPress} style={styles.wrap}>
      <View style={[styles.circle, { backgroundColor: colors.primaryMuted, borderColor: colors.primary }]}>
        <Ionicons name="finger-print" size={36} color={colors.primary} />
      </View>
      <Text style={[styles.label, { color: colors.primary }]}>{actionLabel} with {label}</Text>
      {subtitle ? <Text style={[styles.sub, { color: colors.textMuted }]}>{subtitle}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.lg },
  circle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  label: { fontSize: FontSize.md, fontWeight: '700' },
  sub: { fontSize: FontSize.xs },
});
