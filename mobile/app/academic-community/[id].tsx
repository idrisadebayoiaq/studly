import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import {
  getAcademicDiscussions,
  getAcademicSpace,
  getMyMembership,
  joinAcademicSpace,
  reportAcademicDiscussion,
} from '@/services/academic-community';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';

export default function AcademicSpaceDiscussionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const message = useActionMessage();

  const space = useQuery({
    queryKey: ['academic-space', id],
    queryFn: () => getAcademicSpace(id!),
    enabled: Boolean(id),
  });
  const discussions = useQuery({
    queryKey: ['academic-discussions', id],
    queryFn: () => getAcademicDiscussions(id!),
    enabled: Boolean(id),
  });
  const membership = useQuery({
    queryKey: ['academic-space-membership', id, user?.id],
    queryFn: () => getMyMembership(id!, user!.id),
    enabled: Boolean(id && user),
  });

  if (space.isLoading || discussions.isLoading) return <LoadingScreen />;
  if (!space.data) {
    return <Text style={{ color: colors.error, padding: Spacing.md }}>Academic space not found.</Text>;
  }

  const join = async () => {
    try {
      await joinAcademicSpace(space.data.id);
      await Promise.all([space.refetch(), membership.refetch()]);
      message.success('Joined academic space');
    } catch (error) {
      message.error('Could not join space', error instanceof Error ? error.message : 'Try again.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Card style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{space.data.name}</Text>
        {space.data.description ? (
          <Text style={{ color: colors.textSecondary }}>{space.data.description}</Text>
        ) : null}
        {!membership.data ? (
          <Button title="Join space" onPress={join} style={styles.join} />
        ) : null}
      </Card>

      <View style={styles.toolbar}>
        <Text style={[styles.heading, { color: colors.text }]}>Discussions</Text>
        <Button
          title="Start discussion"
          onPress={() => router.push(`/academic-community/create?spaceId=${space.data.id}`)}
        />
      </View>

      <FlatList
        data={discussions.data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={discussions.isRefetching}
            onRefresh={discussions.refetch}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          <Text style={{ color: colors.textMuted, textAlign: 'center', paddingTop: Spacing.xl }}>
            No discussions yet. Start the first thread for this space.
          </Text>
        }
        renderItem={({ item }) => (
          <Card style={styles.discussion}>
            <View style={styles.row}>
              <Avatar
                uri={item.author?.avatar_url}
                name={item.author?.display_name ?? item.author?.username}
                size={36}
              />
              <View style={styles.flex}>
                <Text style={[styles.discussionTitle, { color: colors.text }]}>{item.title}</Text>
                <Text style={{ color: colors.textMuted, fontSize: FontSize.xs }}>
                  {item.author?.display_name ?? item.author?.username ?? 'Member'} ·{' '}
                  {new Date(item.created_at).toLocaleString()}
                </Text>
              </View>
            </View>
            <Text style={{ color: colors.textSecondary }} numberOfLines={4}>
              {item.body}
            </Text>
            {user && item.author_id !== user.id ? (
              <Button
                title="Report"
                variant="ghost"
                onPress={() =>
                  reportAcademicDiscussion(item.id, 'inappropriate')
                    .then(() => message.success('Discussion reported'))
                    .catch((error) =>
                      message.error('Could not report', error instanceof Error ? error.message : 'Try again.')
                    )
                }
              />
            ) : null}
          </Card>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { margin: Spacing.md, marginBottom: 0, gap: Spacing.sm },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  join: { alignSelf: 'flex-start' },
  toolbar: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  heading: { fontSize: FontSize.lg, fontWeight: '800', flex: 1 },
  list: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.sm },
  discussion: { gap: Spacing.sm, marginBottom: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  flex: { flex: 1 },
  discussionTitle: { fontSize: FontSize.md, fontWeight: '800' },
});
