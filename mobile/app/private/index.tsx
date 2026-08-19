import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { usePrivateVault } from '@/contexts/PrivateVaultContext';
import {
  fetchPrivateCollections,
  fetchPrivateItems,
  deletePrivateItem,
} from '@/services/private';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import type { PrivateItemType } from '@/types/private';
import { useEffect } from 'react';

const CREATE_OPTIONS: { type: PrivateItemType; label: string; icon: keyof typeof Ionicons.glyphMap; href: string }[] = [
  { type: 'note', label: 'Note', icon: 'document-text-outline', href: '/private/note/create' },
  { type: 'journal', label: 'Journal', icon: 'book-outline', href: '/private/journal/create' },
  { type: 'goal', label: 'Goal', icon: 'flag-outline', href: '/private/goal/create' },
  { type: 'personal_info', label: 'Personal Info', icon: 'id-card-outline', href: '/private/personal/create' },
  { type: 'document', label: 'Document', icon: 'folder-outline', href: '/private/document/upload' },
];

const TYPE_ICON: Record<PrivateItemType, keyof typeof Ionicons.glyphMap> = {
  note: 'document-text-outline',
  journal: 'book-outline',
  goal: 'flag-outline',
  personal_info: 'id-card-outline',
  document: 'folder-outline',
  media: 'image-outline',
};

export default function PrivateHomeScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { unlocked, lock, touchActivity } = usePrivateVault();

  useEffect(() => {
    if (!unlocked) router.replace('/private/auth');
  }, [unlocked, router]);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['private-items', user?.id],
    queryFn: () => fetchPrivateItems(user!.id),
    enabled: !!user && unlocked,
  });
  const { data: collections = [], isLoading: collectionsLoading } = useQuery({
    queryKey: ['private-collections', user?.id],
    queryFn: () => fetchPrivateCollections(user!.id),
    enabled: !!user && unlocked,
  });

  if (!unlocked) return null;
  if (isLoading || collectionsLoading) return <LoadingScreen />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.createRow}>
        <Pressable
          onPress={() => {
            touchActivity();
            router.push('/private/collection/create');
          }}
          style={[
            styles.customCreateBtn,
            { backgroundColor: colors.primary, borderColor: colors.primary },
          ]}>
          <Ionicons name="add-circle-outline" size={24} color={colors.background} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.background, fontWeight: '900' }}>
              Create custom private save
            </Text>
            <Text style={{ color: colors.background, opacity: 0.8, fontSize: FontSize.xs }}>
              Name it, choose file types, then add a separate PIN or pattern
            </Text>
          </View>
        </Pressable>
        {CREATE_OPTIONS.map((opt) => (
          <Pressable
            key={opt.type}
            onPress={() => { touchActivity(); router.push(opt.href as never); }}
            style={[styles.createBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name={opt.icon} size={22} color={colors.primary} />
            <Text style={[styles.createLabel, { color: colors.textSecondary }]}>{opt.label}</Text>
          </Pressable>
        ))}
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          collections.length ? (
            <View style={styles.collectionsSection}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Custom saves</Text>
              <View style={styles.collectionGrid}>
                {collections.map((collection) => (
                  <Pressable
                    key={collection.id}
                    onPress={() => {
                      touchActivity();
                      router.push(`/private/collection/${collection.id}`);
                    }}
                    style={[
                      styles.collectionCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}>
                    <View style={[styles.collectionIcon, { backgroundColor: colors.surfaceSecondary }]}>
                      <Ionicons name="lock-closed" size={22} color={colors.primary} />
                    </View>
                    <Text style={{ color: colors.text, fontWeight: '800' }} numberOfLines={1}>
                      {collection.name}
                    </Text>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: FontSize.xs,
                        textTransform: 'capitalize',
                      }}>
                      {collection.allowed_type} · {collection.unlock_method}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Private items</Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textMuted }]}>No private items yet. Create one above.</Text>
        }
        renderItem={({ item }) => (
          <Pressable
            style={[styles.row, { borderBottomColor: colors.border }]}
            onPress={() => {
              touchActivity();
              if (item.type === 'note') router.push(`/private/note/${item.id}`);
            }}
            onLongPress={() =>
              Alert.alert('Delete item?', item.title, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () =>
                    deletePrivateItem(item.id).then(() =>
                      queryClient.invalidateQueries({ queryKey: ['private-items'] })
                    ),
                },
              ])
            }>
            <View style={[styles.icon, { backgroundColor: colors.primaryMuted }]}>
              <Ionicons name={TYPE_ICON[item.type]} size={20} color={colors.primary} />
            </View>
            <View style={styles.info}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{item.title || 'Untitled'}</Text>
              <Text style={[styles.meta, { color: colors.textMuted }]}>
                {item.type.replace('_', ' ')} · {new Date(item.updated_at).toLocaleDateString()}
              </Text>
            </View>
          </Pressable>
        )}
      />

      <Pressable onPress={lock} style={[styles.lockBtn, { backgroundColor: colors.surfaceSecondary }]}>
        <Ionicons name="lock-closed" size={18} color={colors.textMuted} />
        <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Lock now</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  createRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, padding: Spacing.md },
  customCreateBtn: {
    width: '100%',
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  createBtn: { width: '30%', minWidth: 100, alignItems: 'center', padding: Spacing.sm, borderRadius: Radius.md, borderWidth: 1, gap: 4 },
  createLabel: { fontSize: FontSize.xs, fontWeight: '600' },
  list: { paddingHorizontal: Spacing.md, paddingBottom: 80 },
  collectionsSection: { gap: Spacing.sm, marginBottom: Spacing.md },
  sectionTitle: { fontSize: FontSize.lg, fontWeight: '900', marginTop: Spacing.sm },
  collectionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  collectionCard: {
    width: '48%',
    minHeight: 120,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: Spacing.xs,
  },
  collectionIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  row: { flexDirection: 'row', gap: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1 },
  icon: { width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, justifyContent: 'center' },
  title: { fontSize: FontSize.md, fontWeight: '700' },
  meta: { fontSize: FontSize.xs, marginTop: 2, textTransform: 'capitalize' },
  empty: { textAlign: 'center', marginTop: 40 },
  lockBtn: { position: 'absolute', bottom: Spacing.lg, alignSelf: 'center', flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: Radius.full },
});
