import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';
import { suppressAppLock } from '@/lib/app-lock-gate';

export type BiometricSupport = {
  available: boolean;
  enrolled: boolean;
  label: string;
};

export async function getBiometricSupport(): Promise<BiometricSupport> {
  if (Platform.OS === 'web') {
    return { available: false, enrolled: false, label: 'Biometrics' };
  }
  try {
    const hardware = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();

    let label = 'Biometrics';
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      label = Platform.OS === 'ios' ? 'Touch ID' : 'Fingerprint';
    } else if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      label = Platform.OS === 'ios' ? 'Face ID' : 'Face unlock';
    }

    return { available: hardware && enrolled, enrolled, label };
  } catch {
    return { available: false, enrolled: false, label: 'Biometrics' };
  }
}

export async function authenticateWithBiometric(promptMessage: string): Promise<boolean> {
  const support = await getBiometricSupport();
  if (!support.available) return false;

  // Biometric UI backgrounds the app — don't treat that as an app-lock event.
  suppressAppLock(120_000);

  try {
    const result = await Promise.race([
      LocalAuthentication.authenticateAsync({
        promptMessage,
        cancelLabel: 'Cancel',
        disableDeviceFallback: false,
        fallbackLabel: 'Use device PIN',
      }),
      new Promise<{ success: false; error: string }>((resolve) =>
        setTimeout(() => resolve({ success: false, error: 'timeout' }), 45_000)
      ),
    ]);
    return !!result.success;
  } catch {
    return false;
  } finally {
    suppressAppLock(5_000);
  }
}

export function keyToBase64(key: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < key.length; i++) binary += String.fromCharCode(key[i]!);
  return btoa(binary);
}

export function keyFromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
