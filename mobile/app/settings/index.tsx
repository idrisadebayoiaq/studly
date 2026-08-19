import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useAdmin } from '@/hooks/useAdmin';
import { useRoles } from '@/contexts/RoleContext';
import { Card } from '@/components/ui/Card';
import { FONT_SCALE_OPTIONS, PALETTE_OPTIONS, Radius, Spacing, ThemeMode } from '@/constants/theme';

const MODES: { id: ThemeMode; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'light', label: 'Light', icon: 'sunny-outline' },
  { id: 'dark', label: 'Dark', icon: 'moon-outline' },
  { id: 'system', label: 'System', icon: 'phone-portrait-outline' },
];

export default function SettingsScreen() {
  const { colors, mode, palette, setMode, setPalette, isDark, fontSize: fs, typography, fontScale, fontMultiplier, setFontScale } = useTheme();
  const { user, signOut } = useAuth();
  const { isAdmin } = useAdmin();
  const { roles, affiliations } = useRoles();
  const router = useRouter();
  const isAcademicAdmin = roles.some((assignment) =>
    ['institution_admin', 'faculty_admin', 'department_admin'].includes(assignment.role)
  );
  const isLecturer =
    roles.some((assignment) => assignment.role === 'lecturer') ||
    affiliations.some(
      (affiliation) =>
        affiliation.status === 'verified' &&
        (affiliation.affiliation_type === 'lecturer' || affiliation.affiliation_type === 'staff')
    );

  const handleSignOut = () => {
    Alert.alert('Sign out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  const activeFg = colors.onPrimary;

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={styles.content}>
      <View style={[styles.brandRow, { backgroundColor: colors.primaryMuted }]}>
        {PALETTE_OPTIONS.map((option) => (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: palette === option.id }}
            onPress={() => setPalette(option.id)}
            style={[
              styles.swatch,
              {
                backgroundColor: option.swatch,
                borderWidth: palette === option.id ? 3 : 1,
                borderColor: palette === option.id ? colors.text : colors.border,
              },
            ]}
          />
        ))}
        <Text style={[styles.brandText, { color: colors.textSecondary, fontSize: fs.sm }]}>
          {PALETTE_OPTIONS.find((option) => option.id === palette)?.label ?? 'Academic Blue'}
        </Text>
      </View>

      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted, fontSize: typography.caption.fontSize }]}>Appearance</Text>
        <Text style={[styles.sectionDesc, { color: colors.textSecondary, fontSize: fs.sm }]}>
          Choose how Studly looks on your device
        </Text>
        <View style={styles.modeRow}>
          {MODES.map((m) => {
            const active = mode === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => setMode(m.id)}
                style={[
                  styles.modeBtn,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceSecondary,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Ionicons name={m.icon} size={22} color={active ? activeFg : colors.text} />
                <Text style={[styles.modeLabel, { color: active ? activeFg : colors.text, fontSize: fs.sm }]}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.preview, { color: colors.textMuted, fontSize: fs.xs }]}>
          Currently showing {isDark ? 'dark' : 'light'} theme
        </Text>
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted, fontSize: fs.xs }]}>Text size</Text>
        <Text style={[styles.sectionDesc, { color: colors.textSecondary, fontSize: fs.sm }]}>
          Adjust text size across Studly — buttons, inputs, and screens update instantly
        </Text>
        <View style={[styles.previewBox, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }]}>
          <Text style={[styles.previewTitle, { color: colors.text, fontSize: typography.sectionTitle.fontSize, lineHeight: typography.sectionTitle.lineHeight }]}>Preview heading</Text>
          <Text style={[styles.previewBody, { color: colors.textSecondary, fontSize: typography.body.fontSize, lineHeight: typography.body.lineHeight }]}>
            This is how body text will look at your chosen size ({Math.round(fontMultiplier * 100)}%).
          </Text>
        </View>
        <View style={styles.fontRow}>
          {FONT_SCALE_OPTIONS.map((opt) => {
            const active = fontScale === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => setFontScale(opt.id)}
                style={[
                  styles.fontBtn,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceSecondary,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text style={[styles.fontBtnLabel, { color: active ? activeFg : colors.text, fontSize: fs.sm }]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.customRow}>
          <Pressable
            onPress={() => setFontScale(`custom:${Math.max(0.8, fontMultiplier - 0.05)}`)}
            style={[styles.stepBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSecondary }]}>
            <Ionicons name="remove" size={20} color={colors.text} />
          </Pressable>
          <Text style={[styles.customLabel, { color: colors.text, fontSize: fs.sm }]}>
            Fine-tune: {Math.round(fontMultiplier * 100)}%
          </Text>
          <Pressable
            onPress={() => setFontScale(`custom:${Math.min(1.5, fontMultiplier + 0.05)}`)}
            style={[styles.stepBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSecondary }]}>
            <Ionicons name="add" size={20} color={colors.text} />
          </Pressable>
        </View>
      </Card>

      {isAdmin ? (
        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Administration</Text>
          <Pressable style={styles.linkRow} onPress={() => router.push('/admin')}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
            <Text style={[styles.linkText, { color: colors.text }]}>Admin Dashboard</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </Card>
      ) : null}

      {isAcademicAdmin ? (
        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Academic administration</Text>
          <Pressable style={styles.linkRow} onPress={() => router.push('/academic-admin')}>
            <Ionicons name="school-outline" size={20} color={colors.primary} />
            <Text style={[styles.linkText, { color: colors.text }]}>Manage institution structure</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </Card>
      ) : null}

      {isLecturer ? (
        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Teaching</Text>
          <Pressable style={styles.linkRow} onPress={() => router.push('/lecturer')}>
            <Ionicons name="easel-outline" size={20} color={colors.primary} />
            <Text style={[styles.linkText, { color: colors.text }]}>Lecturer workspace</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </Card>
      ) : null}

      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Announcements</Text>
        <Pressable style={styles.linkRow} onPress={() => router.push('/academic-announcements')}>
          <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text }]}>Official academic announcements</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => router.push('/announcements')}>
          <Ionicons name="megaphone-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text }]}>Team announcements & feedback</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted, fontSize: fs.xs }]}>Privacy & safety</Text>
        <Pressable style={styles.linkRow} onPress={() => router.push('/settings/privacy-controls')}>
          <Ionicons name="eye-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text, fontSize: fs.md }]}>Privacy controls</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => router.push('/settings/privacy')}>
          <Ionicons name="document-text-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text, fontSize: fs.md }]}>Privacy Policy</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => router.push('/settings/terms')}>
          <Ionicons name="reader-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text, fontSize: fs.md }]}>Terms of Service</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => router.push('/settings/data')}>
          <Ionicons name="download-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text, fontSize: fs.md }]}>Export or delete data</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => router.push('/settings/blocked')}>
          <Ionicons name="ban-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text, fontSize: fs.md }]}>Muted & blocked</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => router.push('/settings/guidelines')}>
          <Ionicons name="heart-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text, fontSize: fs.md }]}>Community Guidelines</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Security</Text>
        <Pressable style={styles.linkRow} onPress={() => router.push('/settings/academic-access')}>
          <Ionicons name="school-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text }]}>Academic access & roles</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => router.push('/settings/security')}>
          <Ionicons name="shield-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text }]}>Private Area & Security</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted, fontSize: fs.xs }]}>Account</Text>
        <View style={styles.linkRow}>
          <Ionicons name="mail-outline" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.linkText, { color: colors.text, fontSize: fs.md }]}>Email</Text>
            <Text style={{ color: colors.textMuted, fontSize: fs.xs }}>{user?.email ?? '—'}</Text>
          </View>
        </View>
        <Pressable style={styles.linkRow} onPress={() => router.push('/profile/edit')}>
          <Ionicons name="person-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text, fontSize: fs.md }]}>Edit Profile</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => router.push('/notifications')}>
          <Ionicons name="notifications-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text, fontSize: fs.md }]}>Notifications inbox</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => router.push('/settings/notifications')}>
          <Ionicons name="options-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text, fontSize: fs.md }]}>Notification preferences</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => router.push('/settings/about')}>
          <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text, fontSize: fs.md }]}>About Studly</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable style={styles.linkRow} onPress={() => router.push('/settings/support')}>
          <Ionicons name="help-circle-outline" size={20} color={colors.primary} />
          <Text style={[styles.linkText, { color: colors.text, fontSize: fs.md }]}>Support</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
        <Pressable onPress={handleSignOut} style={styles.signOut}>
          <Ionicons name="log-out-outline" size={20} color={colors.error} />
          <Text style={{ color: colors.error, fontSize: fs.md, fontWeight: '700' }}>Sign Out</Text>
        </Pressable>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xl, gap: Spacing.md },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.lg,
  },
  swatch: { width: 44, height: 44, borderRadius: Radius.full },
  brandText: { marginLeft: Spacing.sm, fontWeight: '500' },
  section: { gap: Spacing.sm },
  sectionTitle: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  sectionDesc: {},
  modeRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  modeBtn: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    gap: 6,
  },
  modeLabel: { fontWeight: '600' },
  preview: { marginTop: Spacing.xs },
  previewBox: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.xs, marginTop: Spacing.sm },
  previewTitle: { fontWeight: '700' },
  previewBody: { lineHeight: 22 },
  fontRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.sm },
  fontBtn: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.md, borderWidth: 1.5 },
  fontBtnLabel: { fontWeight: '600' },
  customRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.md, marginTop: Spacing.sm },
  stepBtn: { width: 44, height: 44, borderRadius: Radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  customLabel: { fontWeight: '600', minWidth: 120, textAlign: 'center' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm },
  linkText: { flex: 1, fontWeight: '500' },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    marginTop: Spacing.xs,
  },
});
