import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import type { AcademicRecordSource, VerificationStatus } from '@/types/results';

export function SourceBadge({
  source,
  verificationStatus,
}: {
  source: AcademicRecordSource;
  verificationStatus: VerificationStatus;
}) {
  const { colors } = useTheme();
  const verified = source === 'institution_verified' && verificationStatus === 'verified';
  return (
    <View
      accessibilityLabel={verified ? 'Institution verified record' : 'Student entered record'}
      style={[styles.badge, { backgroundColor: verified ? `${colors.success}20` : colors.surfaceSecondary }]}>
      <Text style={{ color: verified ? colors.success : colors.textSecondary, fontWeight: '800', fontSize: FontSize.xs }}>
        {verified ? 'INSTITUTION VERIFIED' : 'STUDENT ENTERED · UNVERIFIED'}
      </Text>
    </View>
  );
}

export function ChoiceSelector({
  title,
  items,
  selectedId,
  onSelect,
}: {
  title: string;
  items: { id: string; label: string }[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.selector}>
      <Text style={{ color: colors.text, fontWeight: '700' }}>{title}</Text>
      <View style={styles.choices}>
        {items.map((item) => {
          const selected = item.id === selectedId;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onSelect(item.id)}
              style={[
                styles.choice,
                {
                  backgroundColor: selected ? colors.primary : colors.surfaceSecondary,
                  borderColor: selected ? colors.primary : colors.border,
                },
              ]}>
              <Text style={{ color: selected ? colors.white : colors.text, fontWeight: '700' }}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
        {!items.length ? <Text style={{ color: colors.textMuted }}>No options available.</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    minHeight: 28,
    justifyContent: 'center',
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
  },
  selector: { gap: Spacing.sm },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  choice: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
  },
});
