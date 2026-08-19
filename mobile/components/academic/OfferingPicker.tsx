import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchMyCourseEnrollments } from '@/services/course-platform';
import { FontSize, Radius, Spacing } from '@/constants/theme';

export function OfferingPicker({
  value,
  onChange,
  label = 'Course offering (optional)',
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  label?: string;
}) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { data = [] } = useQuery({
    queryKey: ['my-course-enrollments', user?.id],
    queryFn: () => fetchMyCourseEnrollments(user!.id),
    enabled: Boolean(user),
  });
  const offerings = data.filter((item) => item.status === 'enrolled' && item.course_offerings);

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View style={styles.options}>
        <Chip label="None" selected={!value} onPress={() => onChange(null)} />
        {offerings.map((enrollment) => (
          <Chip
            key={enrollment.course_offering_id}
            label={
              enrollment.course_offerings?.academic_courses.code ??
              enrollment.course_offerings?.academic_courses.title ??
              'Course'
            }
            selected={value === enrollment.course_offering_id}
            onPress={() => onChange(enrollment.course_offering_id)}
          />
        ))}
      </View>
      {!offerings.length ? (
        <Text style={{ color: colors.textMuted, fontSize: FontSize.xs }}>No enrolled offerings available.</Text>
      ) : null}
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.surfaceSecondary,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}>
      <Text style={{ color: selected ? colors.white : colors.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.sm },
  label: { fontSize: FontSize.sm, fontWeight: '600' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { borderWidth: 1, borderRadius: Radius.full, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
});
