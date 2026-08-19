import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { FontSize, Radius, Spacing } from '@/constants/theme';

type Props = {
  label: string;
  value?: string | null;
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  showChevron?: boolean;
};

export function ProfileInfoRow({ label, value, icon, onPress, showChevron }: Props) {
  const { colors } = useTheme();

  const content = (
    <View style={styles.row}>
      <View style={[styles.iconWrap, { backgroundColor: colors.surfaceSecondary }]}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <View style={styles.textWrap}>
        <Text style={{ fontSize: FontSize.xs, color: colors.textMuted, marginBottom: 2 }}>{label}</Text>
        <Text style={{ fontSize: FontSize.md, color: colors.text, fontWeight: '500' }} numberOfLines={2}>
          {value || 'Not set'}
        </Text>
      </View>
      {showChevron ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}>
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  pressable: { borderRadius: Radius.md },
  pressed: { opacity: 0.7 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: { flex: 1 },
});
