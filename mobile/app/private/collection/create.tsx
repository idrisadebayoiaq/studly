import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { createPrivateCollection } from '@/services/private';
import { patternToSecret } from '@/lib/private-vault';
import { PinPad } from '@/components/private/PinPad';
import { PatternPad } from '@/components/private/PatternPad';
import { Button } from '@/components/ui/Button';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import type {
  PrivateCollectionType,
  PrivateCollectionUnlockMethod,
} from '@/types/private';

const TYPES: {
  value: PrivateCollectionType;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: 'image', label: 'Images', icon: 'images-outline' },
  { value: 'video', label: 'Videos', icon: 'videocam-outline' },
  { value: 'document', label: 'Documents', icon: 'document-outline' },
  { value: 'mixed', label: 'Any files', icon: 'folder-open-outline' },
];

export default function CreatePrivateCollectionScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { success, error: showError } = useActionMessage();
  const [name, setName] = useState('');
  const [type, setType] = useState<PrivateCollectionType>('mixed');
  const [method, setMethod] = useState<PrivateCollectionUnlockMethod>('pin');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pattern, setPattern] = useState<number[]>([]);
  const [confirmPattern, setConfirmPattern] = useState<number[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const secret = method === 'pin' ? pin : patternToSecret(pattern);
  const confirmation = method === 'pin' ? confirmPin : patternToSecret(confirmPattern);

  const create = async () => {
    if (!user || busy) return;
    setBusy(true);
    setFormError('');
    try {
      const collection = await createPrivateCollection({
        userId: user.id,
        name,
        allowedType: type,
        unlockMethod: method,
        credential: secret,
        confirm: confirmation,
      });
      await queryClient.invalidateQueries({ queryKey: ['private-collections', user.id] });
      success('Private save created', 'It has its own separate lock.');
      router.replace(`/private/collection/${collection.id}`);
    } catch (createError) {
      const message = (createError as Error).message;
      setFormError(message);
      showError('Could not create private save', message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>New private save</Text>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>
        This save gets a separate PIN or pattern. There is no recovery if you forget it.
      </Text>

      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Name, e.g. Certificates"
        placeholderTextColor={colors.textMuted}
        maxLength={80}
        style={[
          styles.input,
          { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface },
        ]}
      />

      <Text style={[styles.label, { color: colors.text }]}>What will you store?</Text>
      <View style={styles.typeGrid}>
        {TYPES.map((option) => (
          <Pressable
            key={option.value}
            onPress={() => setType(option.value)}
            style={[
              styles.typeCard,
              {
                borderColor: type === option.value ? colors.primary : colors.border,
                backgroundColor: type === option.value ? colors.surfaceSecondary : colors.surface,
              },
            ]}>
            <Ionicons name={option.icon} size={24} color={colors.primary} />
            <Text style={{ color: colors.text, fontWeight: '700' }}>{option.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.methodRow}>
        {(['pin', 'pattern'] as const).map((value) => (
          <Pressable
            key={value}
            onPress={() => {
              setMethod(value);
              setConfirming(false);
              setPin('');
              setConfirmPin('');
              setPattern([]);
              setConfirmPattern([]);
            }}
            style={[
              styles.method,
              {
                backgroundColor: method === value ? colors.primary : colors.surface,
                borderColor: colors.border,
              },
            ]}>
            <Text
              style={{
                color: method === value ? colors.background : colors.text,
                fontWeight: '800',
              }}>
              {value === 'pin' ? 'Use PIN' : 'Use pattern'}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.label, { color: colors.text }]}>
        {confirming ? 'Confirm the lock' : 'Create the lock'}
      </Text>
      {method === 'pin' ? (
        <PinPad
          value={confirming ? confirmPin : pin}
          onChange={confirming ? setConfirmPin : setPin}
          maxLength={8}
          error={formError}
        />
      ) : (
        <PatternPad
          value={confirming ? confirmPattern : pattern}
          onChange={confirming ? setConfirmPattern : setPattern}
          error={formError}
        />
      )}

      {confirming ? (
        <Button title="Create private save" onPress={create} loading={busy} disabled={busy} />
      ) : (
        <Button
          title="Continue"
          onPress={() => {
            if (!name.trim()) {
              setFormError('Enter a name');
              return;
            }
            if (method === 'pin' ? pin.length < 4 : pattern.length < 4) {
              setFormError(method === 'pin' ? 'Enter at least 4 digits' : 'Connect at least 4 dots');
              return;
            }
            setFormError('');
            setConfirming(true);
          }}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    padding: Spacing.lg,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.md,
  },
  title: { fontSize: FontSize.xl, fontWeight: '900' },
  subtitle: { fontSize: FontSize.sm, lineHeight: 20 },
  label: { fontSize: FontSize.md, fontWeight: '800', marginTop: Spacing.sm },
  input: {
    minHeight: 50,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    fontSize: FontSize.md,
  },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  typeCard: {
    width: '48%',
    minHeight: 86,
    borderWidth: 1,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  methodRow: { flexDirection: 'row', gap: Spacing.sm },
  method: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
