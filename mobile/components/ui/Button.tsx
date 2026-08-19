import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';

type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  icon?: React.ReactNode;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  style,
  icon,
}: ButtonProps) {
  const { colors, typography } = useTheme();
  const isDisabled = disabled || loading;

  const variantStyles = {
    primary: { bg: colors.primary, pressed: colors.primaryHover, text: colors.onPrimary, border: colors.primary },
    secondary: { bg: colors.surfaceSecondary, pressed: colors.surfaceElevated, text: colors.text, border: colors.border },
    outline: { bg: 'transparent', pressed: colors.primaryMuted, text: colors.primary, border: colors.primary },
    ghost: { bg: 'transparent', pressed: colors.primaryMuted, text: colors.primary, border: 'transparent' },
    danger: { bg: colors.error, pressed: colors.error, text: colors.onError, border: colors.error },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={isDisabled || !onPress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: pressed && !isDisabled ? variantStyles.pressed : variantStyles.bg,
          borderColor: variantStyles.border,
          borderWidth: variant === 'outline' ? 1.5 : 0,
          opacity: isDisabled ? 0.5 : 1,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={variantStyles.text} />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text
            style={[
              styles.text,
              {
                color: variantStyles.text,
                fontSize: typography.bodyStrong.fontSize,
                lineHeight: typography.bodyStrong.lineHeight,
                fontWeight: typography.bodyStrong.fontWeight,
              },
            ]}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TouchTarget.min,
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  text: {},
});
