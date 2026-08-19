import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PasswordRequirements } from '@/components/ui/PasswordRequirements';
import { KeyboardScreen } from '@/components/ui/KeyboardScreen';
import { evaluatePassword, passwordErrorMessage } from '@/lib/password';
import { FontSize, Spacing } from '@/constants/theme';

export default function ResetPasswordScreen() {
  const { session, recoveryMode, completePasswordRecovery } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!session || !recoveryMode) {
      Alert.alert('Reset link required', 'Open the latest password reset link from your email.');
      return;
    }
    const passwordError = passwordErrorMessage(password);
    if (passwordError) {
      Alert.alert('Password not ready', passwordError);
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Passwords do not match', 'Enter the same password in both fields.');
      return;
    }

    setLoading(true);
    try {
      await completePasswordRecovery(password);
      Alert.alert('Password updated', 'Your new password is active.');
      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('Could not update password', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardScreen style={{ flex: 1, backgroundColor: colors.background }} includeHeader={false}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Image source={require('../../assets/images/icon.png')} style={styles.logo} contentFit="contain" />
        <Text style={[styles.title, { color: colors.text }]}>Choose a new password</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Use a strong password you do not use on another service.
        </Text>
        <Card style={styles.card}>
          <PasswordInput
            label="New password"
            value={password}
            onChangeText={setPassword}
            placeholder="Create a strong password"
          />
          <PasswordRequirements password={password} alwaysShow />
          <PasswordInput
            label="Confirm new password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Repeat the new password"
            error={
              confirmPassword.length > 0 && password !== confirmPassword
                ? 'Passwords do not match'
                : undefined
            }
          />
          <Button
            title="Update password"
            onPress={submit}
            loading={loading}
            disabled={!evaluatePassword(password).isValid || password !== confirmPassword}
          />
        </Card>
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
    paddingBottom: Spacing.xl * 2,
  },
  logo: {
    width: 84,
    height: 84,
    alignSelf: 'center',
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: FontSize.xl,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: FontSize.md,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  card: {
    gap: Spacing.md,
  },
});
