import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useAuth } from '@/contexts/AuthContext';
import { useOptionalAppLock } from '@/contexts/AppLockContext';
import { useTheme } from '@/contexts/ThemeContext';
import { getBiometricSupport } from '@/lib/biometric';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Card } from '@/components/ui/Card';
import { BiometricUnlockButton } from '@/components/security/BiometricUnlockButton';
import { KeyboardScreen } from '@/components/ui/KeyboardScreen';
import { FontSize, Spacing } from '@/constants/theme';

export default function LoginScreen() {
  const { signIn, signInWithBiometric, biometricLoginAvailable, biometricLoginEmail } = useAuth();
  const appLock = useOptionalAppLock();
  const router = useRouter();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [bioLoading, setBioLoading] = useState(false);
  const [bioLabel, setBioLabel] = useState('Fingerprint');
  const [preferPassword, setPreferPassword] = useState(false);
  const bioPrompted = useRef(false);

  useEffect(() => {
    getBiometricSupport().then((s) => setBioLabel(s.label));
  }, []);

  useEffect(() => {
    if (biometricLoginEmail) setEmail(biometricLoginEmail);
  }, [biometricLoginEmail]);

  useEffect(() => {
    if (!biometricLoginAvailable || bioPrompted.current || preferPassword) return;
    bioPrompted.current = true;
    handleBiometricLogin(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biometricLoginAvailable, preferPassword]);

  const handleBiometricLogin = async (silent = false) => {
    setBioLoading(true);
    try {
      appLock?.skipLockAfterPasswordAuth();
      const ok = await signInWithBiometric();
      if (!ok && !silent) {
        Alert.alert('Fingerprint sign-in failed', 'Use your email and password instead.');
      }
      if (!ok) setPreferPassword(true);
    } finally {
      setBioLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Missing fields', 'Enter your email and password.');
      return;
    }
    setPreferPassword(true);
    setLoading(true);
    try {
      // Skip immediate app-lock after password auth (user already proved identity).
      appLock?.skipLockAfterPasswordAuth();
      // Refresh biometric tokens silently if fingerprint login was previously enabled —
      // save no longer triggers a SecureStore biometric prompt.
      await signIn(email.trim(), password, biometricLoginAvailable);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Try again.';
      if (message.toLowerCase().includes('email not confirmed')) {
        router.push({
          pathname: '/(auth)/verify-email',
          params: { email: email.trim() },
        });
      } else {
        Alert.alert('Login failed', message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardScreen style={[styles.flex, { backgroundColor: colors.background }]} includeHeader={false}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Image source={require('../../assets/images/icon.png')} style={styles.logo} contentFit="contain" />
          <Text style={[styles.title, { color: colors.text }]}>Studly</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Academic life, organized</Text>
        </View>

        {biometricLoginAvailable && !preferPassword ? (
          <View style={styles.bioSection}>
            <BiometricUnlockButton
              label={bioLabel}
              onPress={() => handleBiometricLogin(false)}
              subtitle={bioLoading ? 'Authenticating…' : 'Or cancel and sign in with password'}
              actionLabel="Sign in"
            />
            <Pressable onPress={() => setPreferPassword(true)} style={styles.switchToPassword}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Sign in with password instead</Text>
            </Pressable>
          </View>
        ) : null}

        {preferPassword || !biometricLoginAvailable ? (
          <Card style={styles.card}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Welcome back</Text>
            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="you@school.edu"
            />
            <PasswordInput label="Password" value={password} onChangeText={setPassword} placeholder="••••••••" />
            <Link href="/(auth)/forgot-password" style={{ color: colors.primary, fontWeight: '600', marginBottom: 4 }}>
              Forgot password?
            </Link>
            <Button title="Sign In with Password" onPress={handleLogin} loading={loading} style={styles.button} />
            {biometricLoginAvailable ? (
              <Pressable
                onPress={() => {
                  setPreferPassword(false);
                  bioPrompted.current = false;
                }}
                style={styles.switchToPassword}>
                <Text style={{ color: colors.primary, fontWeight: '600' }}>Use {bioLabel} instead</Text>
              </Pressable>
            ) : null}
          </Card>
        ) : null}

        <Text style={[styles.footer, { color: colors.textSecondary }]}>
          New here?{' '}
          <Link href="/(auth)/signup" style={{ color: colors.primary, fontWeight: '600' }}>
            Create account
          </Link>
        </Text>
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, padding: Spacing.lg, justifyContent: 'center', paddingBottom: Spacing.xl * 2 },
  header: { alignItems: 'center', marginBottom: Spacing.lg },
  logo: { width: 72, height: 72, marginBottom: Spacing.md },
  title: { fontSize: FontSize.xxl, fontWeight: '800' },
  subtitle: { fontSize: FontSize.md, marginTop: 4 },
  bioSection: { alignItems: 'center', marginBottom: Spacing.md },
  switchToPassword: { marginTop: Spacing.md, padding: Spacing.sm },
  card: { gap: Spacing.md },
  cardTitle: { fontSize: FontSize.lg, fontWeight: '700', marginBottom: Spacing.xs },
  button: { marginTop: Spacing.sm },
  footer: { textAlign: 'center', marginTop: Spacing.lg },
});
