import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { Link } from 'expo-router';
import { Image } from 'expo-image';
import { supabase } from '@/lib/supabase';
import { getAuthRedirectUrl } from '@/lib/auth-redirect';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { KeyboardScreen } from '@/components/ui/KeyboardScreen';
import { Spacing } from '@/constants/theme';

export default function ForgotPasswordScreen() {
  const { colors, fontSize: fs } = useTheme();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleReset = async () => {
    if (!email.trim()) {
      Alert.alert('Email required', 'Enter the email for your Studly account.');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: getAuthRedirectUrl('/reset-password'),
      });
      if (error) throw error;
      setSent(true);
      Alert.alert('Check your email', 'We sent a password reset link if that account exists.');
    } catch (e) {
      Alert.alert('Could not send reset', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardScreen style={{ flex: 1, backgroundColor: colors.background }} includeHeader={false}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Image source={require('../../assets/images/icon.png')} style={styles.logo} contentFit="contain" />
        <Text style={[styles.title, { color: colors.text, fontSize: fs.xl }]}>Reset password</Text>
        <Text style={[styles.sub, { color: colors.textSecondary, fontSize: fs.sm }]}>
          Enter your account email and we&apos;ll send a reset link.
        </Text>
        <Card style={styles.card}>
          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@school.edu"
          />
          <Button title={sent ? 'Resend link' : 'Send reset link'} onPress={handleReset} loading={loading} />
        </Card>
        <Text style={[styles.footer, { color: colors.textSecondary, fontSize: fs.sm }]}>
          Remembered it?{' '}
          <Link href="/(auth)/login" style={{ color: colors.primary, fontWeight: '600' }}>
            Sign in
          </Link>
        </Text>
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: Spacing.lg, justifyContent: 'center', paddingBottom: Spacing.xl * 2 },
  logo: { width: 64, height: 64, alignSelf: 'center', marginBottom: Spacing.md },
  title: { fontWeight: '800', textAlign: 'center' },
  sub: { textAlign: 'center', marginTop: 8, marginBottom: Spacing.lg, lineHeight: 22 },
  card: { gap: Spacing.md },
  footer: { textAlign: 'center', marginTop: Spacing.lg },
});
