import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PasswordRequirements } from '@/components/ui/PasswordRequirements';
import { Card } from '@/components/ui/Card';
import { KeyboardScreen } from '@/components/ui/KeyboardScreen';
import { evaluatePassword, passwordErrorMessage } from '@/lib/password';
import { FontSize, Spacing } from '@/constants/theme';

export default function SignupScreen() {
  const { signUp } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSignup = async () => {
    if (!displayName || !email || !password) {
      Alert.alert('Missing fields', 'Fill in all fields.');
      return;
    }
    const { isValid } = evaluatePassword(password);
    if (!isValid) {
      Alert.alert('Weak password', passwordErrorMessage(password) ?? 'Password does not meet requirements.');
      return;
    }
    setLoading(true);
    try {
      const result = await signUp(email.trim(), password, displayName.trim());
      if (result.requiresEmailConfirmation) {
        router.replace({
          pathname: '/(auth)/verify-email',
          params: { email: email.trim() },
        });
      } else {
        router.replace('/(tabs)');
      }
    } catch (e: unknown) {
      Alert.alert('Signup failed', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardScreen style={[styles.flex, { backgroundColor: colors.background }]} includeHeader={false}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Image source={require('../../assets/images/icon.png')} style={styles.logo} contentFit="contain" />
          <Text style={[styles.title, { color: colors.text }]}>Join Studly</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Create your academic account</Text>
        </View>

        <Card style={styles.card}>
          <Input label="Full name" value={displayName} onChangeText={setDisplayName} placeholder="Alex Johnson" />
          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@school.edu"
          />
          <PasswordInput
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Create a strong password"
            hint="Tap the eye icon to show or hide"
            error={
              password.length > 0 && !evaluatePassword(password).isValid
                ? 'Requirements not met yet'
                : undefined
            }
          />
          <PasswordRequirements password={password} alwaysShow />
          <Button
            title="Create Account"
            onPress={handleSignup}
            loading={loading}
            disabled={!evaluatePassword(password).isValid}
            style={styles.button}
          />
        </Card>

        <Text style={[styles.footer, { color: colors.textSecondary }]}>
          Already have an account?{' '}
          <Link href="/(auth)/login" style={{ color: colors.primary, fontWeight: '600' }}>
            Sign in
          </Link>
        </Text>
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, padding: Spacing.lg, justifyContent: 'center', paddingBottom: Spacing.xl * 2 },
  header: { alignItems: 'center', marginBottom: Spacing.xl },
  logo: { width: 72, height: 72, marginBottom: Spacing.md },
  title: { fontSize: FontSize.xxl, fontWeight: '800' },
  subtitle: { fontSize: FontSize.md, marginTop: 4 },
  card: { gap: Spacing.md },
  button: { marginTop: Spacing.sm },
  footer: { textAlign: 'center', marginTop: Spacing.lg },
});
