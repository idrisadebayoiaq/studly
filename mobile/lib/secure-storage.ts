import * as SecureStore from 'expo-secure-store';

type SecureOptions = {
  requireAuthentication?: boolean;
  authenticationPrompt?: string;
};

export async function getSecureItem(key: string, options?: SecureOptions) {
  return SecureStore.getItemAsync(key, options);
}

export async function setSecureItem(key: string, value: string, options?: SecureOptions) {
  await SecureStore.setItemAsync(key, value, options);
}

export async function deleteSecureItem(key: string) {
  await SecureStore.deleteItemAsync(key);
}
