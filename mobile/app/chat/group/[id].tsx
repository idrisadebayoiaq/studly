import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchConversationMembers, removeGroupMember } from '@/services/chat';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';

export default function GroupDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['conv-members', id],
    queryFn: () => fetchConversationMembers(id!),
    enabled: !!id,
  });

  const myRole = members.find((m) => m.user_id === user?.id)?.role;
  const isAdmin = myRole === 'admin';

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => removeGroupMember(id!, memberId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conv-members', id] }),
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  if (isLoading) return <LoadingScreen />;

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={members}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        <Text style={[styles.title, { color: colors.textMuted }]}>
          {members.length} members {isAdmin ? '(you are admin)' : ''}
        </Text>
      }
      renderItem={({ item }) => (
        <View style={[styles.row, { borderBottomColor: colors.border }]}>
          <Avatar uri={item.profiles?.avatar_url} name={item.profiles?.display_name} size={44} />
          <View style={styles.info}>
            <Text style={[styles.name, { color: colors.text }]}>{item.profiles?.display_name ?? 'Student'}</Text>
            <Text style={[styles.role, { color: colors.textMuted }]}>{item.role}</Text>
          </View>
          {isAdmin && item.user_id !== user?.id ? (
            <Button
              title="Remove"
              variant="ghost"
              onPress={() =>
                Alert.alert('Remove member?', '', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Remove', style: 'destructive', onPress: () => removeMutation.mutate(item.user_id) },
                ])
              }
            />
          ) : null}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: Spacing.md },
  title: { fontSize: FontSize.sm, fontWeight: '700', marginBottom: Spacing.md, textTransform: 'uppercase' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1 },
  info: { flex: 1 },
  name: { fontSize: FontSize.md, fontWeight: '700' },
  role: { fontSize: FontSize.xs, textTransform: 'capitalize' },
});
