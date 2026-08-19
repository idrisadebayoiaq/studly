import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import type { Profile } from '@/types/database';

export type FieldVisibility = {
  show_bio?: boolean;
  show_school?: boolean;
  show_department?: boolean;
  show_level?: boolean;
  show_location?: boolean;
  show_website?: boolean;
  show_joined?: boolean;
};

type Props = {
  profile: Profile;
  visibility: FieldVisibility;
};

function formatJoined(iso?: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function ProfileAbout({ profile, visibility }: Props) {
  const { colors, fontSize: fs } = useTheme();

  const rows = (
    [
      { icon: 'person-outline' as const, label: 'Name', value: profile.display_name, show: true },
      { icon: 'ribbon-outline' as const, label: 'Level', value: profile.course_level, show: visibility.show_level !== false },
      { icon: 'library-outline' as const, label: 'Department', value: profile.department, show: visibility.show_department !== false },
      { icon: 'school-outline' as const, label: 'School', value: profile.schools?.name, show: visibility.show_school !== false },
      { icon: 'location-outline' as const, label: 'Location', value: profile.location, show: visibility.show_location !== false },
      { icon: 'globe-outline' as const, label: 'Website', value: profile.website, show: visibility.show_website !== false },
      { icon: 'calendar-outline' as const, label: 'Joined', value: formatJoined(profile.created_at), show: visibility.show_joined !== false },
    ] as const
  ).filter((r) => r.show && !!r.value);

  if (!rows.length) {
    return (
      <View style={styles.empty}>
        <Text style={{ color: colors.textMuted }}>No details to show</Text>
      </View>
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {rows.map((row) => (
        <View key={row.label} style={styles.row}>
          <Ionicons name={row.icon} size={18} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.textMuted, fontSize: fs.xs }}>{row.label}</Text>
            <Text style={{ color: colors.text, fontSize: fs.sm, fontWeight: '600', marginTop: 2 }}>{row.value}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    margin: Spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  row: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  empty: { padding: Spacing.xl, alignItems: 'center' },
});
