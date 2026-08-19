import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Button } from '@/components/ui/Button';
import { FontSize, Spacing } from '@/constants/theme';

type Props = {
  onUnlock: () => Promise<boolean>;
  /** Called after the user proves their account password (session already exists). */
  onPasswordVerified: () => void;
  label: string;
};

export function AppLockOverlay({ onUnlock, onPasswordVerified, label }: Props) {
  const { colors } = useTheme();
  const { user, signIn, signOut, persistBiometricLogin } = useAuth();
  const [loading, setLoading] = useState(false);
  const [hint, setHint] = useState('');
  const [mode, setMode] = useState<'bio' | 'password'>('bio');
  const [password, setPassword] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    // Auto-prompt fingerprint once when the lock screen appears.
    // If the user already switched to password mode, don't fight them.
    if (mode !== 'bio') return;
    void handleUnlock(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auto-prompt once on mount / mode switch to bio
  }, [mode]);

  const handleUnlock = async (auto = false) => {
    setLoading(true);
    setHint('');
    try {
      const ok = await onUnlock();
      if (!ok) {
        setHint(
          auto
            ? 'Canceled or unavailable — tap below to retry, or use your password'
            : 'Try again, use your password, or sign out'
        );
      }
    } catch {
      setHint('Fingerprint failed — use your password or sign out');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordUnlock = async () => {
    if (!user?.email || !password) {
      setHint('Enter your account password');
      return;
    }
    setLoading(true);
    setHint('');
    try {
      await signIn(user.email, password, false);
      // Refresh stored fingerprint-login tokens without another biometric prompt.
      await persistBiometricLogin().catch(() => {});
      onPasswordVerified();
    } catch (e) {
      setHint(e instanceof Error ? e.message : 'Incorrect password');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      setHint('Could not sign out — try again');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.overlay, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.iconWrap, { backgroundColor: colors.primaryMuted }]}>
        <Ionicons name={mode === 'bio' ? 'finger-print' : 'key-outline'} size={48} color={colors.primary} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>Studly is locked</Text>
      <Text style={[styles.sub, { color: colors.textMuted }]}>
        {mode === 'bio'
          ? `Use ${label} to continue — you stay signed in`
          : 'Enter your account password to unlock'}
      </Text>
      {hint ? <Text style={[styles.hint, { color: colors.textSecondary }]}>{hint}</Text> : null}

      {mode === 'bio' ? (
        <Pressable
          onPress={() => handleUnlock(false)}
          disabled={loading}
          style={[styles.btn, { backgroundColor: colors.primary, opacity: loading ? 0.7 : 1 }]}>
          {loading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Ionicons name="finger-print" size={22} color={colors.white} />
              <Text style={[styles.btnText, { color: colors.white }]}>Unlock with {label}</Text>
            </>
          )}
        </Pressable>
      ) : (
        <View style={styles.passwordBox}>
          <Text style={[styles.email, { color: colors.textMuted }]}>{user?.email}</Text>
          <PasswordInput
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Your Studly password"
          />
          <Button title="Unlock with password" onPress={handlePasswordUnlock} loading={loading} />
        </View>
      )}

      <Pressable
        onPress={() => {
          setHint('');
          setMode((m) => (m === 'bio' ? 'password' : 'bio'));
        }}
        style={styles.linkBtn}
        disabled={loading || signingOut}>
        <Text style={{ color: colors.primary, fontWeight: '700' }}>
          {mode === 'bio' ? 'Use password instead' : `Use ${label} instead`}
        </Text>
      </Pressable>

      <Pressable onPress={handleSignOut} style={styles.linkBtn} disabled={loading || signingOut}>
        {signingOut ? (
          <ActivityIndicator color={colors.textMuted} />
        ) : (
          <Text style={{ color: colors.textMuted }}>Sign out</Text>
        )}
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    zIndex: 9999,
    elevation: 9999,
  },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  title: { fontSize: FontSize.xxl, fontWeight: '800' },
  sub: { fontSize: FontSize.md, marginTop: Spacing.sm, textAlign: 'center' },
  hint: { fontSize: FontSize.sm, marginTop: Spacing.md, textAlign: 'center', lineHeight: 20 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xl,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: 28,
    minHeight: 52,
    minWidth: 220,
    justifyContent: 'center',
  },
  btnText: { fontSize: FontSize.md, fontWeight: '700' },
  passwordBox: { width: '100%', marginTop: Spacing.lg, gap: Spacing.sm },
  email: { fontSize: FontSize.sm, textAlign: 'center', marginBottom: Spacing.xs },
  linkBtn: { marginTop: Spacing.lg, padding: Spacing.sm },
});
