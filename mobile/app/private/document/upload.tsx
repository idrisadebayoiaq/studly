import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { uploadPrivateFile } from '@/services/private';
import { withAppLockSuppressed } from '@/lib/app-lock-gate';
import { Button } from '@/components/ui/Button';
import { FontSize, Spacing } from '@/constants/theme';

export default function UploadPrivateDocumentScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async () => {
      return withAppLockSuppressed(async () => {
        const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
        if (result.canceled || !result.assets[0]) return;
        const asset = result.assets[0];
        return uploadPrivateFile(
          user!.id,
          asset.uri,
          asset.name,
          asset.mimeType ?? 'application/octet-stream',
          'document'
        );
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-items'] });
      router.back();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.text, { color: colors.textSecondary }]}>
        Files are encrypted on your device before upload. Only you can decrypt them.
      </Text>
      <Button title="Pick Document" onPress={() => mutation.mutate()} loading={mutation.isPending} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: Spacing.lg, gap: Spacing.lg, justifyContent: 'center' },
  text: { fontSize: FontSize.sm, lineHeight: 22, textAlign: 'center' },
});
