import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { usePrivateVault, type VaultCredentialMethod } from '@/contexts/PrivateVaultContext';
import { suppressAppLock } from '@/lib/app-lock-gate';
import { patternToSecret } from '@/lib/private-vault';
import { SECURITY_QUESTIONS } from '@/services/security';
import { PinPad } from '@/components/private/PinPad';
import { PatternPad } from '@/components/private/PatternPad';
import { BiometricUnlockButton } from '@/components/security/BiometricUnlockButton';
import { Button } from '@/components/ui/Button';
import { FontSize, Radius, Spacing } from '@/constants/theme';

type Step =
  | 'choose_method'
  | 'setup'
  | 'confirm'
  | 'security_q'
  | 'enable_bio'
  | 'unlock'
  | 'forgot_answer'
  | 'forgot_method'
  | 'forgot_setup'
  | 'forgot_confirm'
  | 'change_method'
  | 'change_setup'
  | 'change_confirm'
  | 'set_question'
  | 'bootstrap_password'
  | 'bootstrap_question';

export default function PrivateAuthScreen() {
  const { colors, fontSize: fs } = useTheme();
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const {
    vaultConfigured,
    setupVault,
    unlockWithPin,
    unlockWithPattern,
    unlockWithBiometric,
    enableVaultBiometric,
    changeCredential,
    setSecurityQuestion,
    bootstrapSecurityQuestion,
    resetCredentialWithSecurityAnswer,
    verifySecurityAnswer,
    settings,
    lockoutRemainingMs,
    unlocked,
    biometricLabel,
    vaultBiometricAvailable,
    hasPin,
    hasPattern,
    hasSecurityQuestion,
  } = usePrivateVault();

  const initialStep = useMemo<Step>(() => {
    if (mode === 'change') return 'change_method';
    if (mode === 'question') return unlocked ? 'set_question' : 'bootstrap_password';
    if (mode === 'reset') return hasSecurityQuestion ? 'forgot_answer' : 'bootstrap_password';
    if (mode === 'bootstrap') return 'bootstrap_password';
    return vaultConfigured ? 'unlock' : 'choose_method';
  }, [mode, vaultConfigured, unlocked, hasSecurityQuestion]);

  const [step, setStep] = useState<Step>(initialStep);
  const [method, setMethod] = useState<VaultCredentialMethod>(hasPattern && !hasPin ? 'pattern' : 'pin');
  const [unlockTab, setUnlockTab] = useState<VaultCredentialMethod>(hasPin ? 'pin' : 'pattern');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pattern, setPattern] = useState<number[]>([]);
  const [confirmPattern, setConfirmPattern] = useState<number[]>([]);
  const [securityQuestion, setSecurityQuestionLocal] = useState<string>(SECURITY_QUESTIONS[0]);
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const bioAttempted = useRef(false);
  const unlockInFlight = useRef(false);

  useEffect(() => {
    suppressAppLock(180_000);
  }, []);

  useEffect(() => {
    setStep(initialStep);
  }, [initialStep]);

  useEffect(() => {
    if (unlocked && step === 'unlock') router.replace('/private');
  }, [unlocked, router, step]);

  useEffect(() => {
    if (step !== 'unlock' || !vaultBiometricAvailable || bioAttempted.current) return;
    bioAttempted.current = true;
    setBusy(true);
    unlockWithBiometric()
      .then((ok) => {
        if (ok) router.replace('/private');
      })
      .finally(() => setBusy(false));
  }, [step, vaultBiometricAvailable, unlockWithBiometric, router]);

  const clearCreds = () => {
    setPin('');
    setConfirmPin('');
    setPattern([]);
    setConfirmPattern([]);
    setError('');
  };

  const currentSecret = method === 'pin' ? pin : patternToSecret(pattern);
  const confirmSecret = method === 'pin' ? confirmPin : patternToSecret(confirmPattern);

  const handleSetupContinue = () => {
    if (method === 'pin' && pin.length < 4) {
      setError('Enter at least 4 digits');
      return;
    }
    if (method === 'pattern' && pattern.length < 4) {
      setError('Connect at least 4 dots');
      return;
    }
    setError('');
    setStep('confirm');
  };

  const handleConfirmSetup = () => {
    if (currentSecret !== confirmSecret) {
      setError('Does not match — try again');
      if (method === 'pin') setConfirmPin('');
      else setConfirmPattern([]);
      return;
    }
    setError('');
    setStep('security_q');
  };

  const handleFinishSetup = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await setupVault({
        method,
        credential: currentSecret,
        confirm: confirmSecret,
        securityQuestion,
        securityAnswer,
      });
      setStep('enable_bio');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Setup failed');
    } finally {
      setBusy(false);
    }
  };

  const handleEnableBio = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const ok = await enableVaultBiometric();
      if (!ok) {
        Alert.alert('Could not enable biometrics', 'You can turn it on later in Settings → Security.');
      }
      router.replace('/private');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockPin = async (code: string) => {
    if (unlockInFlight.current || busy) return;
    if (code.length < 4) return;
    if (lockoutRemainingMs > 0) {
      setError(`Try again in ${Math.ceil(lockoutRemainingMs / 1000)}s`);
      return;
    }
    unlockInFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const ok = await unlockWithPin(code);
      if (ok) router.replace('/private');
      else {
        setPin('');
        setError('Incorrect PIN');
      }
    } finally {
      unlockInFlight.current = false;
      setBusy(false);
    }
  };

  const handleUnlockPattern = async (cells: number[]) => {
    if (unlockInFlight.current || busy || cells.length < 4) return;
    if (lockoutRemainingMs > 0) {
      setError(`Try again in ${Math.ceil(lockoutRemainingMs / 1000)}s`);
      return;
    }
    unlockInFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const ok = await unlockWithPattern(cells);
      if (ok) router.replace('/private');
      else {
        setPattern([]);
        setError('Incorrect pattern');
      }
    } finally {
      unlockInFlight.current = false;
      setBusy(false);
    }
  };

  const handleBiometric = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const ok = await unlockWithBiometric();
      if (ok) router.replace('/private');
      else setError(`Biometric unlock failed. Use ${hasPin ? 'PIN' : 'pattern'}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleForgotReset = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await resetCredentialWithSecurityAnswer({
        answer: securityAnswer,
        method,
        credential: currentSecret,
        confirm: confirmSecret,
      });
      Alert.alert('Updated', 'Your unlock method was reset.');
      router.replace('/private');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Reset failed');
    } finally {
      setBusy(false);
    }
  };

  const handleChange = async () => {
    if (busy) return;
    if (!unlocked) {
      Alert.alert('Unlock required', 'Open your private area first, then change credentials.');
      router.replace('/private/auth');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await changeCredential({ method, credential: currentSecret, confirm: confirmSecret });
      Alert.alert('Updated', method === 'pin' ? 'PIN updated.' : 'Pattern updated.');
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveQuestion = async () => {
    if (busy) return;
    if (!unlocked) {
      Alert.alert('Unlock required', 'Unlock private area first.');
      router.replace('/private/auth');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await setSecurityQuestion(securityQuestion, securityAnswer);
      Alert.alert('Saved', 'Security question updated.');
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  };

  const handleBootstrapQuestion = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await bootstrapSecurityQuestion({
        accountPassword,
        question: securityQuestion,
        answer: securityAnswer,
      });
      Alert.alert(
        'Recovery ready',
        'Your security question is saved. You can now reset your PIN or pattern with it.',
        [
          {
            text: 'Reset unlock now',
            onPress: () => {
              clearCreds();
              setStep('forgot_method');
            },
          },
          { text: 'Done', onPress: () => router.back() },
        ]
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  };

  const MethodPicker = ({
    value,
    onChange,
  }: {
    value: VaultCredentialMethod;
    onChange: (m: VaultCredentialMethod) => void;
  }) => (
    <View style={styles.tabs}>
      {(['pin', 'pattern'] as const).map((m) => (
        <Pressable
          key={m}
          onPress={() => onChange(m)}
          style={[
            styles.tab,
            {
              backgroundColor: value === m ? colors.primary : colors.surfaceSecondary,
              borderColor: colors.border,
            },
          ]}>
          <Text style={{ color: value === m ? colors.background : colors.text, fontWeight: '700', fontSize: fs.sm }}>
            {m === 'pin' ? 'PIN' : 'Pattern'}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  const QuestionPicker = () => (
    <View style={{ width: '100%', gap: Spacing.sm }}>
      <Text style={{ color: colors.text, fontWeight: '700', fontSize: fs.md }}>Security question</Text>
      <Text style={{ color: colors.textMuted, fontSize: fs.sm }}>
        You will need this answer to reset your PIN or pattern
      </Text>
      {SECURITY_QUESTIONS.map((q) => (
        <Pressable
          key={q}
          onPress={() => setSecurityQuestionLocal(q)}
          style={[
            styles.qOption,
            {
              borderColor: securityQuestion === q ? colors.primary : colors.border,
              backgroundColor: securityQuestion === q ? colors.surfaceSecondary : colors.surface,
            },
          ]}>
          <Text style={{ color: colors.text, fontSize: fs.sm }}>{q}</Text>
        </Pressable>
      ))}
      <TextInput
        value={securityAnswer}
        onChangeText={setSecurityAnswer}
        placeholder="Your answer"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        style={[
          styles.answerInput,
          { color: colors.text, borderColor: colors.border, backgroundColor: colors.background, fontSize: fs.md },
        ]}
      />
    </View>
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled">
      <View style={[styles.iconWrap, { backgroundColor: colors.primaryMuted }]}>
        <Ionicons name="lock-closed" size={32} color={colors.primary} />
      </View>

      {busy ? (
        <View style={styles.busyRow}>
          <ActivityIndicator color={colors.primary} />
          <Text style={{ color: colors.textMuted }}>Please wait…</Text>
        </View>
      ) : null}

      {step === 'choose_method' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>Set up private area</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            Choose how you unlock — you can add PIN, pattern, and fingerprint
          </Text>
          <MethodPicker
            value={method}
            onChange={(m) => {
              setMethod(m);
              clearCreds();
            }}
          />
          <Button title="Continue" onPress={() => setStep('setup')} style={styles.btn} />
        </>
      ) : null}

      {step === 'setup' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>
            {method === 'pin' ? 'Create PIN' : 'Draw pattern'}
          </Text>
          {method === 'pin' ? (
            <PinPad value={pin} onChange={setPin} title="Choose PIN" error={error} maxLength={6} />
          ) : (
            <PatternPad value={pattern} onChange={setPattern} title="Draw pattern" error={error} />
          )}
          <Button title="Continue" onPress={handleSetupContinue} style={styles.btn} disabled={busy} />
          <Pressable onPress={() => setStep('choose_method')}>
            <Text style={{ color: colors.primary }}>Back</Text>
          </Pressable>
        </>
      ) : null}

      {step === 'confirm' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>Confirm</Text>
          {method === 'pin' ? (
            <PinPad value={confirmPin} onChange={setConfirmPin} error={error} maxLength={6} />
          ) : (
            <PatternPad value={confirmPattern} onChange={setConfirmPattern} error={error} />
          )}
          <Button title="Continue" onPress={handleConfirmSetup} style={styles.btn} disabled={busy} />
          <Pressable
            onPress={() => {
              setStep('setup');
              setConfirmPin('');
              setConfirmPattern([]);
            }}>
            <Text style={{ color: colors.primary }}>Back</Text>
          </Pressable>
        </>
      ) : null}

      {step === 'security_q' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>Security question</Text>
          <QuestionPicker />
          {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
          <Button
            title="Create Private Area"
            onPress={handleFinishSetup}
            style={styles.btn}
            loading={busy}
            disabled={busy || securityAnswer.trim().length < 2}
          />
          <Pressable onPress={() => setStep('confirm')}>
            <Text style={{ color: colors.primary }}>Back</Text>
          </Pressable>
        </>
      ) : null}

      {step === 'enable_bio' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>Enable {biometricLabel}?</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            Unlock quickly with {biometricLabel.toLowerCase()} next time — alongside PIN or pattern
          </Text>
          <BiometricUnlockButton label={biometricLabel} onPress={handleEnableBio} />
          <Pressable onPress={() => router.replace('/private')} style={{ marginTop: Spacing.lg }} disabled={busy}>
            <Text style={{ color: colors.textMuted }}>Skip for now</Text>
          </Pressable>
        </>
      ) : null}

      {step === 'unlock' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>Unlock private area</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>Use PIN, pattern, or fingerprint</Text>
          {hasPin && hasPattern ? (
            <MethodPicker
              value={unlockTab}
              onChange={(m) => {
                setUnlockTab(m);
                clearCreds();
              }}
            />
          ) : null}

          {(hasPin && (!hasPattern || unlockTab === 'pin')) ? (
            <>
              <PinPad
                value={pin}
                onChange={(v) => {
                  setPin(v);
                  setError('');
                }}
                error={error}
                maxLength={6}
              />
              <Button
                title="Unlock"
                onPress={() => handleUnlockPin(pin)}
                style={styles.btn}
                loading={busy}
                disabled={busy || pin.length < 4 || lockoutRemainingMs > 0}
              />
            </>
          ) : hasPattern ? (
            <PatternPad
              value={pattern}
              onChange={(v) => {
                setPattern(v);
                setError('');
              }}
              onComplete={handleUnlockPattern}
              error={error}
              disabled={busy || lockoutRemainingMs > 0}
            />
          ) : (
            <Text style={{ color: colors.error }}>No unlock method configured</Text>
          )}

          {vaultBiometricAvailable ? (
            <BiometricUnlockButton
              label={biometricLabel}
              onPress={handleBiometric}
              subtitle="Tap to use fingerprint"
            />
          ) : settings?.biometric_enabled ? (
            <Text style={[styles.sub, { color: colors.textMuted, marginTop: Spacing.md }]}>
              Unlock once with PIN/pattern to restore {biometricLabel.toLowerCase()}
            </Text>
          ) : null}

          {hasSecurityQuestion ? (
            <Pressable
              onPress={() => {
                clearCreds();
                setSecurityAnswer('');
                setStep('forgot_answer');
              }}
              style={{ marginTop: Spacing.md }}>
              <Text style={{ color: colors.primary, fontWeight: '600' }}>Forgot PIN or pattern?</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => {
                setAccountPassword('');
                setSecurityAnswer('');
                setStep('bootstrap_password');
              }}
              style={{ marginTop: Spacing.md }}>
              <Text style={{ color: colors.primary, fontWeight: '600', textAlign: 'center' }}>
                Forgot PIN? Set a security question to recover
              </Text>
            </Pressable>
          )}
        </>
      ) : null}

      {step === 'bootstrap_password' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>Verify your account</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            Enter your Studly password to set a recovery question — then you can reset your private PIN
          </Text>
          <TextInput
            value={accountPassword}
            onChangeText={setAccountPassword}
            placeholder="Account password"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            style={[
              styles.answerInput,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface, fontSize: fs.md },
            ]}
          />
          {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
          <Button
            title="Continue"
            onPress={() => {
              if (accountPassword.length < 6) {
                setError('Enter your account password');
                return;
              }
              setError('');
              setStep('bootstrap_question');
            }}
            style={styles.btn}
          />
          <Pressable onPress={() => setStep(vaultConfigured ? 'unlock' : 'choose_method')}>
            <Text style={{ color: colors.primary }}>Back</Text>
          </Pressable>
        </>
      ) : null}

      {step === 'bootstrap_question' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>Create recovery question</Text>
          <QuestionPicker />
          {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
          <Button
            title="Save & continue"
            onPress={handleBootstrapQuestion}
            style={styles.btn}
            loading={busy}
            disabled={busy || securityAnswer.trim().length < 2 || !accountPassword}
          />
          <Pressable onPress={() => setStep('bootstrap_password')}>
            <Text style={{ color: colors.primary }}>Back</Text>
          </Pressable>
        </>
      ) : null}

      {step === 'forgot_answer' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>Reset unlock</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>{settings?.security_question}</Text>
          <TextInput
            value={securityAnswer}
            onChangeText={setSecurityAnswer}
            placeholder="Your answer"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            style={[
              styles.answerInput,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface, fontSize: fs.md },
            ]}
          />
          {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
          <Button
            title="Continue"
            onPress={async () => {
              if (securityAnswer.trim().length < 2) {
                setError('Enter your answer');
                return;
              }
              setBusy(true);
              setError('');
              try {
                const ok = await verifySecurityAnswer(securityAnswer);
                if (!ok) {
                  setError('Incorrect answer');
                  return;
                }
                setStep('forgot_method');
              } finally {
                setBusy(false);
              }
            }}
            style={styles.btn}
            loading={busy}
          />
          <Pressable onPress={() => setStep('unlock')}>
            <Text style={{ color: colors.primary }}>Back</Text>
          </Pressable>
        </>
      ) : null}

      {step === 'forgot_method' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>New unlock method</Text>
          <MethodPicker
            value={method}
            onChange={(m) => {
              setMethod(m);
              clearCreds();
            }}
          />
          <Button title="Continue" onPress={() => setStep('forgot_setup')} style={styles.btn} />
          <Pressable onPress={() => setStep('forgot_answer')}>
            <Text style={{ color: colors.primary }}>Back</Text>
          </Pressable>
        </>
      ) : null}

      {step === 'forgot_setup' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>
            {method === 'pin' ? 'New PIN' : 'New pattern'}
          </Text>
          {method === 'pin' ? (
            <PinPad value={pin} onChange={setPin} error={error} maxLength={6} />
          ) : (
            <PatternPad value={pattern} onChange={setPattern} error={error} />
          )}
          <Button
            title="Continue"
            onPress={() => {
              if (method === 'pin' && pin.length < 4) {
                setError('Enter at least 4 digits');
                return;
              }
              if (method === 'pattern' && pattern.length < 4) {
                setError('Connect at least 4 dots');
                return;
              }
              setError('');
              setStep('forgot_confirm');
            }}
            style={styles.btn}
          />
        </>
      ) : null}

      {step === 'forgot_confirm' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>Confirm</Text>
          {method === 'pin' ? (
            <PinPad value={confirmPin} onChange={setConfirmPin} error={error} maxLength={6} />
          ) : (
            <PatternPad value={confirmPattern} onChange={setConfirmPattern} error={error} />
          )}
          <Button title="Reset & Unlock" onPress={handleForgotReset} style={styles.btn} loading={busy} />
        </>
      ) : null}

      {step === 'change_method' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>Change unlock</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>Update PIN or add/change pattern</Text>
          <MethodPicker
            value={method}
            onChange={(m) => {
              setMethod(m);
              clearCreds();
            }}
          />
          <Button title="Continue" onPress={() => setStep('change_setup')} style={styles.btn} />
        </>
      ) : null}

      {step === 'change_setup' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>
            {method === 'pin' ? 'New PIN' : 'New pattern'}
          </Text>
          {method === 'pin' ? (
            <PinPad value={pin} onChange={setPin} error={error} maxLength={6} />
          ) : (
            <PatternPad value={pattern} onChange={setPattern} error={error} />
          )}
          <Button
            title="Continue"
            onPress={() => {
              if (method === 'pin' && pin.length < 4) {
                setError('Enter at least 4 digits');
                return;
              }
              if (method === 'pattern' && pattern.length < 4) {
                setError('Connect at least 4 dots');
                return;
              }
              setError('');
              setStep('change_confirm');
            }}
            style={styles.btn}
          />
        </>
      ) : null}

      {step === 'change_confirm' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>Confirm</Text>
          {method === 'pin' ? (
            <PinPad value={confirmPin} onChange={setConfirmPin} error={error} maxLength={6} />
          ) : (
            <PatternPad value={confirmPattern} onChange={setConfirmPattern} error={error} />
          )}
          <Button title="Save" onPress={handleChange} style={styles.btn} loading={busy} />
        </>
      ) : null}

      {step === 'set_question' ? (
        <>
          <Text style={[styles.title, { color: colors.text }]}>
            {hasSecurityQuestion ? 'Update security question' : 'Add security question'}
          </Text>
          <QuestionPicker />
          {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
          <Button
            title="Save"
            onPress={handleSaveQuestion}
            style={styles.btn}
            loading={busy}
            disabled={busy || securityAnswer.trim().length < 2}
          />
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingBottom: Spacing.xl * 2,
    flexGrow: 1,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: FontSize.xl, fontWeight: '800', textAlign: 'center' },
  sub: { fontSize: FontSize.sm, textAlign: 'center', marginBottom: Spacing.sm },
  btn: { marginTop: Spacing.md, width: '100%' },
  busyRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  tabs: { flexDirection: 'row', gap: Spacing.sm, width: '100%' },
  tab: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  qOption: {
    width: '100%',
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  answerInput: {
    width: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minHeight: 48,
  },
});
