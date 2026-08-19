import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { Radius, Spacing } from '@/constants/theme';
import { VERIFICATION_LABELS, type VerificationStatus } from '@/types/finance';

type VerificationBadgeProps = {
  status: VerificationStatus;
};

export function VerificationBadge({ status }: VerificationBadgeProps) {
  const { colors, fontSize: fs } = useTheme();
  const palette = {
    self_reported: { background: colors.surfaceSecondary, text: colors.textSecondary },
    receipt_attached: { background: colors.primaryMuted, text: colors.primary },
    verified: { background: colors.success, text: colors.onSuccess },
  }[status];

  return (
    <View
      accessibilityLabel={`Verification status: ${VERIFICATION_LABELS[status]}`}
      style={[styles.badge, { backgroundColor: palette.background }]}>
      <Text style={[styles.label, { color: palette.text, fontSize: fs.xs }]}>
        {VERIFICATION_LABELS[status]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  label: { fontWeight: '800', letterSpacing: 0.4 },
});
