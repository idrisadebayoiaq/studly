import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useAppLock } from '@/contexts/AppLockContext';
import { usePrivateVault } from '@/contexts/PrivateVaultContext';
import { saveSecurityPreferences } from '@/services/security';
import { supabase } from '@/lib/supabase';
import { evaluatePassword, passwordErrorMessage } from '@/lib/password';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PasswordRequirements } from '@/components/ui/PasswordRequirements';
import { FontSize, Spacing } from '@/constants/theme';

const LOCK_OPTIONS = [
  { label: '1 minute', seconds: 60 },
  { label: '2 minutes', seconds: 120 },
  { label: '5 minutes', seconds: 300 },
  { label: '15 minutes', seconds: 900 },
];

export default function SecuritySettingsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const {
    appLockEnabled,
    setAppLockEnabled,
    biometricLabel,
    biometricAvailable,
  } = useAppLock();
  const {
    settings,
    refreshSettings,
    vaultConfigured,
    enableVaultBiometric,
    disableVaultBiometric,
    vaultBiometricAvailable,
    unlocked,
    biometricLabel: vaultBioLabel,
    hasSecurityQuestion,
  } = usePrivateVault();

  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const mutation = useMutation({
    mutationFn: (updates: Parameters<typeof saveSecurityPreferences>[1]) =>
      saveSecurityPreferences(user!.id, updates),
    onSuccess: () => refreshSettings(),
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const changePassword = async () => {
    const { isValid } = evaluatePassword(newPassword);
    if (!isValid) {
      Alert.alert('Weak password', passwordErrorMessage(newPassword) ?? 'Requirements not met.');
      return;
    }
    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      Alert.alert('Updated', 'Your password has been changed.');
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Could not update password.');
    } finally {
      setChangingPassword(false);
    }
  };

  const toggleAppLock = async (enabled: boolean) => {
    try {
      await setAppLockEnabled(enabled);
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed');
    }
  };

  const toggleVaultBiometric = async (enabled: boolean) => {
    if (enabled) {
      if (!vaultConfigured) {
        Alert.alert('Set up private area first', 'Create a PIN or pattern before enabling fingerprint unlock.');
        return;
      }
      if (!unlocked) {
        Alert.alert('Unlock required', 'Open your private area with PIN once, then enable fingerprint.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Unlock now', onPress: () => router.push('/private/auth') },
        ]);
        return;
      }
      const ok = await enableVaultBiometric();
      if (!ok) Alert.alert('Failed', `Could not save ${vaultBioLabel} key. Try again after unlocking with PIN.`);
    } else {
      await disableVaultBiometric();
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Change password</Text>
        <PasswordInput
          label="New password"
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="Create a strong password"
          error={
            newPassword.length > 0 && !evaluatePassword(newPassword).isValid
              ? 'Requirements not met yet'
              : undefined
          }
        />
        <PasswordRequirements password={newPassword} />
        <Button
          title="Update password"
          onPress={changePassword}
          loading={changingPassword}
          disabled={!evaluatePassword(newPassword).isValid}
          style={{ marginTop: Spacing.sm }}
        />
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>App lock & fingerprint login</Text>
        <Text style={[styles.desc, { color: colors.textSecondary }]}>
          When enabled, {biometricLabel} unlocks Studly when you open the app or return from background — you stay
          signed in and do not need your password again. After signing out, you can sign back in with {biometricLabel}{' '}
          or your password (cancel the fingerprint prompt to use password).
        </Text>
        <View style={styles.row}>
          <Text style={[styles.rowLabel, { color: colors.text }]}>Lock app & enable fingerprint login</Text>
          <Switch
            value={appLockEnabled}
            onValueChange={toggleAppLock}
            disabled={!biometricAvailable}
            trackColor={{ true: colors.primary }}
          />
        </View>
        {!biometricAvailable ? (
          <Text style={[styles.hint, { color: colors.textMuted }]}>Set up fingerprint or Face ID in your device settings first</Text>
        ) : appLockEnabled ? (
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            Fingerprint login is active — use password anytime by canceling the prompt on the login screen
          </Text>
        ) : null}
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Private area</Text>
        <Text style={[styles.desc, { color: colors.textSecondary }]}>
          Hidden vault — long-press your avatar on Home for 2 seconds. Unlock with PIN, pattern, or fingerprint.
        </Text>
        {!vaultConfigured ? (
          <Button title="Set Up Private Area" onPress={() => router.push('/private/auth')} style={{ marginTop: Spacing.md }} />
        ) : (
          <>
            <Button title="Open Private Area" variant="secondary" onPress={() => router.push('/private/auth')} style={{ marginTop: Spacing.sm }} />
            <Button
              title="Change PIN or pattern"
              variant="outline"
              onPress={() => {
                if (!unlocked) {
                  Alert.alert('Unlock required', 'Open private area once, then change credentials.', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Unlock', onPress: () => router.push('/private/auth') },
                  ]);
                  return;
                }
                router.push('/private/auth?mode=change' as never);
              }}
              style={{ marginTop: Spacing.sm }}
            />
            <Button
              title={hasSecurityQuestion ? 'Update security question' : 'Add security question'}
              variant="outline"
              onPress={() => {
                if (!unlocked && !hasSecurityQuestion) {
                  router.push('/private/auth?mode=bootstrap' as never);
                  return;
                }
                if (!unlocked) {
                  Alert.alert('Unlock required', 'Unlock private area to update your security question.', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Unlock', onPress: () => router.push('/private/auth') },
                  ]);
                  return;
                }
                router.push('/private/auth?mode=question' as never);
              }}
              style={{ marginTop: Spacing.sm }}
            />
            {hasSecurityQuestion ? (
              <Button
                title="Reset PIN / pattern"
                variant="outline"
                onPress={() => router.push('/private/auth?mode=reset' as never)}
                style={{ marginTop: Spacing.sm }}
              />
            ) : (
              <>
                <Text style={[styles.hint, { color: colors.warning }]}>
                  Forgot your PIN? Add a security question with your account password — no unlock needed.
                </Text>
                <Button
                  title="Recover with security question"
                  variant="outline"
                  onPress={() => router.push('/private/auth?mode=bootstrap' as never)}
                  style={{ marginTop: Spacing.sm }}
                />
              </>
            )}
            <View style={[styles.row, { marginTop: Spacing.md }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowLabel, { color: colors.text }]}>{vaultBioLabel} for private area</Text>
                <Text style={[styles.hint, { color: colors.textMuted }]}>
                  {vaultBiometricAvailable
                    ? 'Enabled — tap fingerprint on unlock screen'
                    : 'Unlock with PIN or pattern first to enable'}
                </Text>
              </View>
              <Switch
                value={!!settings?.biometric_enabled && vaultBiometricAvailable}
                onValueChange={toggleVaultBiometric}
                disabled={!biometricAvailable || !vaultConfigured}
                trackColor={{ true: colors.primary }}
              />
            </View>
          </>
        )}
      </Card>

      {vaultConfigured && settings ? (
        <>
          <Card style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Private auto-lock</Text>
            <Text style={[styles.desc, { color: colors.textSecondary }]}>Lock vault after inactivity</Text>
            <View style={styles.options}>
              {LOCK_OPTIONS.map((opt) => (
                <Button
                  key={opt.seconds}
                  title={opt.label}
                  variant={settings.auto_lock_seconds === opt.seconds ? 'primary' : 'secondary'}
                  onPress={() => mutation.mutate({ auto_lock_seconds: opt.seconds })}
                  style={styles.optBtn}
                />
              ))}
            </View>
          </Card>

          <Card style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Community guidelines</Text>
            <Text style={[styles.desc, { color: colors.textSecondary }]}>Safety policy for all content including private area</Text>
            <Button title="View Guidelines" variant="outline" onPress={() => router.push('/settings/guidelines')} style={{ marginTop: Spacing.sm }} />
          </Card>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  section: { gap: Spacing.sm },
  sectionTitle: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  desc: { fontSize: FontSize.sm, lineHeight: 20 },
  hint: { fontSize: FontSize.xs, marginTop: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: Spacing.sm },
  rowLabel: { fontSize: FontSize.md, fontWeight: '500' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.sm },
  optBtn: { minWidth: 100 },
});
