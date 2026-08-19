import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { evaluatePassword } from '@/lib/password';
import { Spacing } from '@/constants/theme';

type Props = {
  password: string;
  /** When false, hide the checklist until the user starts typing */
  alwaysShow?: boolean;
};

export function PasswordRequirements({ password, alwaysShow = false }: Props) {
  const { colors, fontSize: fs } = useTheme();
  if (!alwaysShow && password.length === 0) return null;

  const { checks, isValid } = evaluatePassword(password);

  return (
    <View style={[styles.box, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }]}>
      <Text style={[styles.title, { color: isValid ? colors.success : colors.text, fontSize: fs.sm }]}>
        {isValid ? 'Password meets all requirements' : 'Password requirements'}
      </Text>
      {checks.map((c) => (
        <View key={c.id} style={styles.row}>
          <Ionicons
            name={c.ok ? 'checkmark-circle' : 'ellipse-outline'}
            size={18}
            color={c.ok ? colors.success : colors.error}
          />
          <Text style={{ color: c.ok ? colors.textSecondary : colors.error, fontSize: fs.sm, flex: 1 }}>
            {c.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 12, padding: Spacing.md, gap: Spacing.sm },
  title: { fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
