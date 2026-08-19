import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Spacing } from '@/constants/theme';

export default function WelcomeScreen() {
  const { colors, fontSize: fs } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.hero, { backgroundColor: colors.primaryMuted }]}>
        <Image source={require('../../assets/images/icon.png')} style={styles.logo} contentFit="contain" />
        <Text style={[styles.brand, { color: colors.primary, fontSize: fs.xxl }]}>Studly</Text>
        <Text style={[styles.tagline, { color: colors.primary, fontSize: fs.md }]}>
          Academic life, organized.
        </Text>
      </View>

      <View style={styles.actions}>
        <Link href="/(auth)/signup" asChild>
          <Button title="Create account" />
        </Link>
        <Link href="/(auth)/login" asChild>
          <Button title="Sign in" variant="secondary" />
        </Link>
        <Text style={[styles.footer, { color: colors.textMuted, fontSize: fs.xs }]}>
          By continuing you agree to our Community Guidelines and Privacy Policy.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
  },
  logo: { width: 96, height: 96 },
  brand: { fontWeight: '800' },
  tagline: { textAlign: 'center', lineHeight: 24 },
  actions: { padding: Spacing.lg, gap: Spacing.sm, paddingBottom: Spacing.xl },
  footer: { textAlign: 'center', marginTop: Spacing.sm, lineHeight: 18 },
});
