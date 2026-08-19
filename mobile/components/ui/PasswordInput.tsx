import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { Radius, Spacing } from '@/constants/theme';

type PasswordInputProps = Omit<TextInputProps, 'secureTextEntry'> & {
  label?: string;
  error?: string;
  hint?: string;
};

export function PasswordInput({ label, error, hint, style, ...props }: PasswordInputProps) {
  const { colors, fontSize: fs } = useTheme();
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={[styles.label, { color: colors.text, fontSize: fs.sm }]}>{label}</Text> : null}
      <View style={styles.row}>
        <TextInput
          placeholderTextColor={colors.textMuted}
          secureTextEntry={!visible}
          style={[
            styles.input,
            {
              backgroundColor: colors.surface,
              borderColor: error ? colors.error : colors.border,
              color: colors.text,
              fontSize: fs.md,
            },
            style,
          ]}
          {...props}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          style={[styles.eye, { borderColor: colors.border, backgroundColor: colors.surface }]}
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}>
          <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
        </Pressable>
      </View>
      {error ? (
        <Text style={[styles.error, { color: colors.error, fontSize: fs.xs }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.hint, { color: colors.textMuted, fontSize: fs.xs }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.xs },
  label: { fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: Spacing.sm },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  eye: {
    width: 48,
    borderWidth: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: {},
  hint: {},
});
