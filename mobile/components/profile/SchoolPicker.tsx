import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { School } from '@/types/database';
import { useTheme } from '@/contexts/ThemeContext';
import { findOrCreateSchool } from '@/services/profiles';
import { Radius, Spacing } from '@/constants/theme';

type Props = {
  schools: School[];
  selectedId: string | null;
  onSelect: (schoolId: string | null, school?: School | null) => void;
  label?: string;
  /** Extra schools created this session that are not yet in the schools query cache. */
  extras?: School[];
};

export function SchoolPicker({
  schools,
  selectedId,
  onSelect,
  label = 'School',
  extras = [],
}: Props) {
  const { colors, fontSize: fs } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  const allSchools = useMemo(() => {
    const map = new Map<string, School>();
    for (const s of [...schools, ...extras]) map.set(s.id, s);
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [schools, extras]);

  const selected = allSchools.find((s) => s.id === selectedId);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allSchools;
    return allSchools.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.city ?? '').toLowerCase().includes(q) ||
        (s.country ?? '').toLowerCase().includes(q)
    );
  }, [allSchools, query]);

  const exactMatch = allSchools.some((s) => s.name.toLowerCase() === query.trim().toLowerCase());
  const canAdd = query.trim().length >= 2 && !exactMatch;

  const handleAddCustom = async () => {
    const name = query.trim();
    if (name.length < 2) return;
    setAdding(true);
    setError('');
    try {
      const school = await findOrCreateSchool(name);
      onSelect(school.id, school);
      setOpen(false);
      setQuery('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add school');
    } finally {
      setAdding(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: colors.text, fontSize: fs.sm }]}>{label}</Text>
      <Pressable
        style={[styles.trigger, { backgroundColor: colors.surface, borderColor: colors.border }]}
        onPress={() => setOpen(true)}>
        <Ionicons name="school-outline" size={18} color={colors.primary} />
        <Text style={[styles.triggerText, { color: colors.text, fontSize: fs.md }]} numberOfLines={1}>
          {selected ? selected.name : 'Select or type your school'}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
      <Text style={{ color: colors.textMuted, fontSize: fs.xs }}>
        Pick from the list or type your school name — it still counts for nearby friends.
      </Text>

      <Modal visible={open} animationType="slide" transparent>
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.sheetTitle, { color: colors.text, fontSize: fs.lg }]}>Your school</Text>
              <Pressable onPress={() => setOpen(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
            </View>

            <View style={[styles.searchRow, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search or type school name"
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text, fontSize: fs.md }]}
                autoFocus
              />
            </View>

            {error ? <Text style={{ color: colors.error, paddingHorizontal: Spacing.lg }}>{error}</Text> : null}

            {canAdd ? (
              <Pressable
                style={[styles.addRow, { backgroundColor: colors.primaryMuted }]}
                onPress={handleAddCustom}
                disabled={adding}>
                {adding ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <>
                    <Ionicons name="add-circle" size={22} color={colors.primary} />
                    <Text style={{ color: colors.primary, fontWeight: '700', flex: 1, fontSize: fs.md }}>
                      Add “{query.trim()}”
                    </Text>
                  </>
                )}
              </Pressable>
            ) : null}

            <Pressable
              style={[styles.option, { borderBottomColor: colors.border }]}
              onPress={() => {
                onSelect(null, null);
                setOpen(false);
              }}>
              <Text style={{ color: colors.textMuted, fontSize: fs.md }}>No school</Text>
            </Pressable>

            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable
                  style={[
                    styles.option,
                    { borderBottomColor: colors.border },
                    selectedId === item.id && { backgroundColor: colors.surfaceSecondary },
                  ]}
                  onPress={() => {
                    onSelect(item.id, item);
                    setOpen(false);
                    setQuery('');
                  }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '600', fontSize: fs.md }}>{item.name}</Text>
                    {item.city ? (
                      <Text style={{ color: colors.textMuted, fontSize: fs.xs, marginTop: 2 }}>
                        {item.city}
                        {item.country ? `, ${item.country}` : ''}
                      </Text>
                    ) : null}
                  </View>
                  {selectedId === item.id ? (
                    <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                  ) : null}
                </Pressable>
              )}
              ListEmptyComponent={
                <Text style={{ color: colors.textMuted, textAlign: 'center', padding: Spacing.lg }}>
                  No matches — add your school above.
                </Text>
              }
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.xs },
  label: { fontWeight: '600' },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  triggerText: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    maxHeight: '78%',
    paddingBottom: Spacing.xl,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
  },
  sheetTitle: { fontWeight: '700' },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    margin: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  searchInput: { flex: 1, paddingVertical: Spacing.xs },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
