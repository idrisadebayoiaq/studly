import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { useConfirmDialog } from '@/contexts/ConfirmDialogContext';
import { usePrivateVault } from '@/contexts/PrivateVaultContext';
import {
  deletePrivateCollection,
  deletePrivateItem,
  downloadPrivateFile,
  fetchCollectionItems,
  fetchPrivateCollections,
  unlockPrivateCollection,
  uploadCollectionFile,
} from '@/services/private';
import { getCollectionSessionKey, lockCollection, patternToSecret } from '@/lib/private-vault';
import { pickImage, pickVideo } from '@/lib/storage';
import { withAppLockSuppressed } from '@/lib/app-lock-gate';
import { PinPad } from '@/components/private/PinPad';
import { PatternPad } from '@/components/private/PatternPad';
import { Button } from '@/components/ui/Button';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import type { PrivateCollectionType } from '@/types/private';

const FILE_ICON: Record<PrivateCollectionType, keyof typeof Ionicons.glyphMap> = {
  image: 'image-outline',
  video: 'videocam-outline',
  document: 'document-outline',
  mixed: 'folder-outline',
};

export default function PrivateCollectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { unlocked: vaultUnlocked, touchActivity } = usePrivateVault();
  const { success, error: showError } = useActionMessage();
  const { confirm } = useConfirmDialog();
  const [collectionUnlocked, setCollectionUnlocked] = useState(
    Boolean(id && getCollectionSessionKey(id))
  );
  const [pin, setPin] = useState('');
  const [pattern, setPattern] = useState<number[]>([]);
  const [unlockError, setUnlockError] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [uploadType, setUploadType] = useState<Exclude<PrivateCollectionType, 'mixed'>>('image');
  const [itemName, setItemName] = useState('');

  useEffect(() => {
    if (!vaultUnlocked) router.replace('/private/auth');
  }, [router, vaultUnlocked]);

  useEffect(
    () => () => {
      if (id) lockCollection(id);
    },
    [id]
  );

  const { data: collections = [], isLoading: collectionLoading } = useQuery({
    queryKey: ['private-collections', user?.id],
    queryFn: () => fetchPrivateCollections(user!.id),
    enabled: !!user && vaultUnlocked,
  });
  const collection = useMemo(
    () => collections.find((candidate) => candidate.id === id),
    [collections, id]
  );

  useEffect(() => {
    if (collection && collection.allowed_type !== 'mixed') {
      setUploadType(collection.allowed_type);
    }
  }, [collection?.allowed_type]);

  const { data: items = [], isLoading: itemsLoading } = useQuery({
    queryKey: ['private-collection-items', id],
    queryFn: () => fetchCollectionItems(id!),
    enabled: !!id && collectionUnlocked,
  });

  const unlock = async (secret: string) => {
    if (!collection || unlocking) return;
    setUnlocking(true);
    setUnlockError('');
    try {
      await unlockPrivateCollection(collection, secret);
      touchActivity();
      setCollectionUnlocked(true);
      setPin('');
      setPattern([]);
      await queryClient.invalidateQueries({ queryKey: ['private-collections', user?.id] });
    } catch (error) {
      setUnlockError((error as Error).message);
      setPin('');
      setPattern([]);
    } finally {
      setUnlocking(false);
    }
  };

  const uploadMutation = useMutation({
    mutationFn: async () =>
      withAppLockSuppressed(async () => {
        if (!user || !collection) return;
        if (uploadType === 'document') {
          const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
          if (result.canceled || !result.assets[0]) return;
          const asset = result.assets[0];
          return uploadCollectionFile({
            userId: user.id,
            collectionId: collection.id,
            uri: asset.uri,
            fileName: asset.name,
            displayName: itemName,
            mimeType: asset.mimeType ?? 'application/octet-stream',
            mediaType: 'document',
          });
        }
        const asset =
          uploadType === 'video'
            ? await pickVideo()
            : await pickImage([4, 3], { allowsEditing: false });
        if (!asset) return;
        return uploadCollectionFile({
          userId: user.id,
          collectionId: collection.id,
          uri: asset.uri,
          fileName: asset.fileName ?? `${uploadType}-${Date.now()}`,
          displayName: itemName,
          mimeType:
            asset.mimeType ?? (uploadType === 'video' ? 'video/mp4' : 'image/jpeg'),
          mediaType: uploadType,
        });
      }),
    onSuccess: async (result) => {
      if (!result) return;
      setItemName('');
      touchActivity();
      await queryClient.invalidateQueries({ queryKey: ['private-collection-items', id] });
      success('Saved securely', 'The file was encrypted before upload.');
    },
    onError: (error: Error) => showError('Could not save file', error.message),
  });

  if (!vaultUnlocked) return null;
  if (collectionLoading) return <LoadingScreen />;
  if (!collection) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.textMuted }}>Private save not found.</Text>
      </View>
    );
  }

  if (!collectionUnlocked) {
    return (
      <View style={[styles.unlockPage, { backgroundColor: colors.background }]}>
        <View style={[styles.lockIcon, { backgroundColor: colors.surfaceSecondary }]}>
          <Ionicons name="lock-closed" size={32} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{collection.name}</Text>
        <Text style={{ color: colors.textMuted, textAlign: 'center' }}>
          This save has a separate {collection.unlock_method}.
        </Text>
        {collection.unlock_method === 'pin' ? (
          <>
            <PinPad
              value={pin}
              onChange={(value) => {
                setPin(value);
                setUnlockError('');
              }}
              maxLength={8}
              error={unlockError}
            />
            <Button
              title="Unlock save"
              onPress={() => unlock(pin)}
              loading={unlocking}
              disabled={pin.length < 4 || unlocking}
              style={styles.wideButton}
            />
          </>
        ) : (
          <PatternPad
            value={pattern}
            onChange={(value) => {
              setPattern(value);
              setUnlockError('');
            }}
            onComplete={(cells) => unlock(patternToSecret(cells))}
            error={unlockError}
            disabled={unlocking}
          />
        )}
      </View>
    );
  }

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>{collection.name}</Text>
          <Text style={{ color: colors.textMuted, textTransform: 'capitalize' }}>
            {collection.allowed_type} files · separate {collection.unlock_method}
          </Text>
        </View>
        <Pressable
          accessibilityLabel="Delete private save"
          onPress={() =>
            confirm({
              title: 'Delete this private save?',
              message: 'Every encrypted file, database record, and storage object inside it will be permanently removed.',
              icon: 'trash-outline',
              confirmLabel: 'Delete all',
              destructive: true,
              onConfirm: async () => {
                try {
                  await deletePrivateCollection(collection.id);
                  await queryClient.invalidateQueries({
                    queryKey: ['private-collections', user?.id],
                  });
                  success('Private save deleted');
                  router.back();
                } catch (error) {
                  showError('Delete failed', (error as Error).message);
                }
              },
            })
          }
          style={[styles.iconButton, { backgroundColor: colors.surfaceSecondary }]}>
          <Ionicons name="trash-outline" size={21} color={colors.error} />
        </Pressable>
      </View>

      <View style={[styles.uploadCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TextInput
          value={itemName}
          onChangeText={setItemName}
          placeholder="Optional name for the next file"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text, borderColor: colors.border }]}
        />
        {collection.allowed_type === 'mixed' ? (
          <View style={styles.typeRow}>
            {(['image', 'video', 'document'] as const).map((type) => (
              <Pressable
                key={type}
                onPress={() => setUploadType(type)}
                style={[
                  styles.typeChip,
                  {
                    backgroundColor:
                      uploadType === type ? colors.primary : colors.surfaceSecondary,
                  },
                ]}>
                <Text
                  style={{
                    color: uploadType === type ? colors.background : colors.text,
                    fontWeight: '700',
                    textTransform: 'capitalize',
                  }}>
                  {type}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Button
          title={`Add ${uploadType}`}
          onPress={() => uploadMutation.mutate()}
          loading={uploadMutation.isPending}
        />
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          itemsLoading ? (
            <LoadingScreen />
          ) : (
            <Text style={[styles.empty, { color: colors.textMuted }]}>
              Nothing saved here yet.
            </Text>
          )
        }
        renderItem={({ item }) => {
          const mediaType = String(item.metadata?.media_type ?? 'document') as PrivateCollectionType;
          return (
            <Pressable
              onPress={async () => {
                try {
                  touchActivity();
                  const localUri = await downloadPrivateFile(item);
                  if (!(await Sharing.isAvailableAsync())) {
                    throw new Error('File preview is unavailable on this device');
                  }
                  await Sharing.shareAsync(localUri, { mimeType: item.mime_type ?? undefined });
                } catch (error) {
                  showError('Could not open file', (error as Error).message);
                }
              }}
              onLongPress={() =>
                confirm({
                  title: 'Delete file?',
                  message: `${item.title} will be removed from the database and storage.`,
                  icon: 'trash-outline',
                  confirmLabel: 'Delete',
                  destructive: true,
                  onConfirm: async () => {
                    try {
                      await deletePrivateItem(item.id);
                      await queryClient.invalidateQueries({
                        queryKey: ['private-collection-items', id],
                      });
                      success('File deleted');
                    } catch (error) {
                      showError('Delete failed', (error as Error).message);
                    }
                  },
                })
              }
              style={[styles.row, { borderBottomColor: colors.border }]}>
              <View style={[styles.fileIcon, { backgroundColor: colors.surfaceSecondary }]}>
                <Ionicons
                  name={FILE_ICON[mediaType] ?? 'document-outline'}
                  size={22}
                  color={colors.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '800' }} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: FontSize.xs }}>
                  {new Date(item.created_at).toLocaleString()}
                </Text>
              </View>
              <Ionicons name="open-outline" size={19} color={colors.textMuted} />
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: '100%', maxWidth: 900, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  unlockPage: {
    flex: 1,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  lockIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: FontSize.xl, fontWeight: '900' },
  wideButton: { width: '100%' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadCard: {
    marginHorizontal: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: Spacing.sm,
  },
  input: {
    minHeight: 46,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
  },
  typeRow: { flexDirection: 'row', gap: Spacing.sm },
  typeChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
  },
  list: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xl },
  empty: { textAlign: 'center', marginTop: Spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fileIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
