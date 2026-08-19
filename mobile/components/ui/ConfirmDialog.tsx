import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { FontSize, Radius, Spacing } from '@/constants/theme';

export type ConfirmOption = {
  label: string;
  onPress: () => void;
  variant?: 'default' | 'primary' | 'destructive';
};

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  options: ConfirmOption[];
  onClose: () => void;
};

export function ConfirmDialog({ visible, title, message, icon = 'help-circle', options, onClose }: Props) {
  const { colors, fontSize: fs } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}>
          <View style={[styles.iconWrap, { backgroundColor: colors.surfaceSecondary }]}>
            <Ionicons name={icon} size={28} color={colors.primary} />
          </View>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: fs.lg, textAlign: 'center' }}>{title}</Text>
          {message ? (
            <Text style={{ color: colors.textSecondary, fontSize: fs.sm, textAlign: 'center', marginTop: Spacing.sm, lineHeight: 20 }}>
              {message}
            </Text>
          ) : null}
          <View style={styles.actions}>
            {options.map((opt) => {
              const bg =
                opt.variant === 'destructive'
                  ? colors.error
                  : opt.variant === 'primary'
                    ? colors.primary
                    : colors.surfaceSecondary;
              const fg = opt.variant === 'default' ? colors.text : colors.white;
              return (
                <Pressable
                  key={opt.label}
                  style={[styles.btn, { backgroundColor: bg, borderColor: colors.border }]}
                  onPress={() => {
                    onClose();
                    opt.onPress();
                  }}>
                  <Text style={{ color: fg, fontWeight: '700', fontSize: fs.sm }}>{opt.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  actions: { width: '100%', gap: Spacing.sm, marginTop: Spacing.md },
  btn: {
    paddingVertical: Spacing.md,
    borderRadius: Radius.lg,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
});
