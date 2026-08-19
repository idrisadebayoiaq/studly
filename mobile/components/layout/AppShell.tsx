import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { useIsDesktopWeb } from '@/hooks/useIsDesktopWeb';
import { Spacing } from '@/constants/theme';

type NavItem = {
  href: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  match: string[];
};

const NAV: NavItem[] = [
  { href: '/', label: 'Home', icon: 'home', match: ['/', ''] },
  { href: '/courses', label: 'Courses', icon: 'library', match: ['/courses'] },
  { href: '/finance', label: 'Finance', icon: 'wallet', match: ['/finance'] },
  { href: '/planner', label: 'Planner', icon: 'checkbox', match: ['/planner', '/tasks', '/assignments', '/exams', '/goals'] },
  { href: '/calendar', label: 'Calendar', icon: 'calendar', match: ['/calendar', '/schedule', '/timetable'] },
  { href: '/study', label: 'Study', icon: 'timer', match: ['/study', '/revision', '/notes', '/past-questions'] },
  { href: '/results', label: 'Results', icon: 'school', match: ['/results', '/progress'] },
  { href: '/academic-community', label: 'Community', icon: 'people', match: ['/academic-community', '/community'] },
  { href: '/chat', label: 'Chat', icon: 'chatbubbles', match: ['/chat'] },
  { href: '/profile', label: 'Profile', icon: 'person-circle', match: ['/profile', '/settings', '/private'] },
];

function isActive(pathname: string, item: NavItem) {
  if (item.href === '/') return pathname === '/' || pathname === '';
  return item.match.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function AppShell({ children }: { children: ReactNode }) {
  const desktop = useIsDesktopWeb();
  const { colors } = useTheme();
  const pathname = usePathname();
  const router = useRouter();

  if (!desktop) {
    return <View style={styles.fill}>{children}</View>;
  }

  return (
    <View style={[styles.desktopRoot, { backgroundColor: colors.background }]}>
      <View style={[styles.sidebar, { backgroundColor: colors.surface, borderRightColor: colors.border }]}>
        <Text style={[styles.brand, { color: colors.primary }]}>Studly</Text>
        {NAV.map((item) => {
          const active = isActive(pathname, item);
          return (
            <Pressable
              key={item.href}
              onPress={() => router.push(item.href as never)}
              style={[
                styles.navItem,
                active && { backgroundColor: colors.primaryMuted },
              ]}>
              <Ionicons name={item.icon} size={20} color={active ? colors.primary : colors.textMuted} />
              <Text style={[styles.navLabel, { color: active ? colors.primary : colors.text }]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.stage}>
        <View style={[styles.canvas, { backgroundColor: colors.background }]}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  desktopRoot: { flex: 1, flexDirection: 'row' },
  sidebar: {
    width: 232,
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.sm,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  brand: {
    fontSize: 22,
    fontWeight: '800',
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.lg,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: 12,
    marginBottom: 4,
  },
  navLabel: { fontSize: 15, fontWeight: '600' },
  stage: { flex: 1, alignItems: 'center' },
  canvas: { flex: 1, width: '100%', maxWidth: 1120 },
});
