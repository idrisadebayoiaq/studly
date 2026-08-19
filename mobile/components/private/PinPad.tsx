import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { FontSize, Radius, Spacing } from '@/constants/theme';

type Props = {
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  title?: string;
  error?: string;
};

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

export function PinPad({ value, onChange, maxLength = 6, title, error }: Props) {
  const { colors } = useTheme();

  const handleKey = (key: string) => {
    if (key === 'del') {
      onChange(value.slice(0, -1));
      return;
    }
    if (!key || value.length >= maxLength) return;
    onChange(value + key);
  };

  return (
    <View style={styles.container}>
      {title ? <Text style={[styles.title, { color: colors.text }]}>{title}</Text> : null}
      <View style={styles.dots}>
        {Array.from({ length: maxLength }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              {
                backgroundColor: i < value.length ? colors.primary : 'transparent',
                borderColor: colors.border,
              },
            ]}
          />
        ))}
      </View>
      {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}
      <View style={styles.grid}>
        {KEYS.map((key, i) => (
          <Pressable
            key={i}
            onPress={() => handleKey(key)}
            style={[styles.key, { backgroundColor: key ? colors.surface : 'transparent', borderColor: colors.border }]}>
            {key === 'del' ? (
              <Ionicons name="backspace-outline" size={22} color={colors.text} />
            ) : key ? (
              <Text style={[styles.keyText, { color: colors.text }]}>{key}</Text>
            ) : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: Spacing.md },
  title: { fontSize: FontSize.lg, fontWeight: '700' },
  dots: { flexDirection: 'row', gap: Spacing.sm },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
  error: { fontSize: FontSize.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: 280, gap: Spacing.sm, marginTop: Spacing.md },
  key: {
    width: 84,
    height: 56,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  keyText: { fontSize: FontSize.xl, fontWeight: '600' },
});
