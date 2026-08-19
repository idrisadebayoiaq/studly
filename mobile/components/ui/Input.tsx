import { useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';

type InputProps = TextInputProps & {
  label?: string;
  error?: string;
  hint?: string;
};

export function Input({ label, error, hint, style, onFocus, onBlur, ...props }: InputProps) {
  const { colors, typography } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      {label ? (
        <Text
          style={{
            color: colors.text,
            fontSize: typography.label.fontSize,
            lineHeight: typography.label.lineHeight,
            fontWeight: typography.label.fontWeight,
          }}>
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.error : focused ? colors.focus : colors.border,
            color: colors.text,
            fontSize: typography.body.fontSize,
            lineHeight: typography.body.lineHeight,
            minHeight: TouchTarget.min,
          },
          style,
        ]}
        {...props}
      />
      {error ? (
        <Text style={{ color: colors.error, fontSize: typography.caption.fontSize, lineHeight: typography.caption.lineHeight }}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={{ color: colors.textMuted, fontSize: typography.caption.fontSize, lineHeight: typography.caption.lineHeight }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.xs },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
});
