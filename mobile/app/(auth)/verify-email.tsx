import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

export default function VerifyEmailScreen() {
  const { email: emailParam } = useLocalSearchParams<{ email?: string }>();
  const { user, resendVerificationEmail, signOut } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const email = emailParam ?? user?.email ?? '';
  const verified = Boolean(user?.email_confirmed_at);

  const resend = async () => {
    if (!email) {
      Alert.alert('Email unavailable', 'Return to sign up and enter your email again.');
      return;
    }
    setLoading(true);
    try {
      await resendVerificationEmail(email);
      Alert.alert('Email sent', 'Check your inbox and spam folder for the verification link.');
    } catch (error) {
      Alert.alert('Could not resend', error instanceof Error ? error.message : 'Try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Image source={require('../../assets/images/icon.png')} style={styles.logo} contentFit="contain" />
      <Text style={[styles.title, { color: colors.text }]}>
        {verified ? 'Email verified' : 'Verify your email'}
      </Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {verified
          ? 'Your Studly account is ready.'
          : `We sent a secure verification link${email ? ` to ${email}` : ''}.`}
      </Text>

      <Card style={styles.card}>
        {verified ? (
          <Button title="Continue to Studly" onPress={() => router.replace('/(tabs)')} />
        ) : (
          <>
            <Button title="Resend verification email" onPress={resend} loading={loading} />
            <Button
              title="Back to sign in"
              variant="secondary"
              onPress={async () => {
                if (user) await signOut();
                router.replace('/(auth)/login');
              }}
            />
          </>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  logo: {
    width: 84,
    height: 84,
    alignSelf: 'center',
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: FontSize.xxl,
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
