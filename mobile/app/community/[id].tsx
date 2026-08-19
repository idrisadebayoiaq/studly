import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  approveJoinRequest,
  fetchCommunity,
  fetchCommunityPosts,
  fetchPendingJoinRequests,
  isCommunityMember,
  joinCommunity,
  rejectJoinRequest,
} from '@/services/communities';
import { fetchProfile } from '@/services/profiles';
import { Avatar, Banner } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

import { ProfileInfoRow } from '@/components/profile/ProfileInfoRow';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

export default function CommunityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'about' | 'posts'>('posts');

  const { data: myProfile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: () => fetchProfile(user!.id),
    enabled: !!user,
  });

  const { data: community, isLoading } = useQuery({
    queryKey: ['community', id],
    queryFn: () => fetchCommunity(id!),
    enabled: !!id,
  });

  const { data: isMember, isLoading: memberLoading } = useQuery({
    queryKey: ['community-member', id, user?.id],
    queryFn: () => isCommunityMember(id!, user!.id),
    enabled: !!id && !!user,
  });

  const { data: posts = [] } = useQuery({
    queryKey: ['community-posts', id],
    queryFn: () => fetchCommunityPosts(id!, user!.id),
    enabled: !!id && !!user && (isMember || community?.visibility === 'public'),
  });

  const { data: joinRequests = [] } = useQuery({
    queryKey: ['community-join-requests', id],
    queryFn: () => fetchPendingJoinRequests(id!),
    enabled: !!id && !!user && community?.owner_id === user.id,
  });

  const joinMutation = useMutation({
    mutationFn: () => joinCommunity(id!, user!.id, myProfile?.school_id),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['community', id] });
      queryClient.invalidateQueries({ queryKey: ['community-member', id] });
      queryClient.invalidateQueries({ queryKey: ['communities'] });
      Alert.alert(result === 'pending' ? 'Request sent' : 'Joined', result === 'pending' ? 'An admin will review your request.' : 'Welcome to the community!');
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const approveMutation = useMutation({
    mutationFn: (requestId: string) => approveJoinRequest(requestId, id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['community-join-requests', id] });
      queryClient.invalidateQueries({ queryKey: ['community', id] });
    },
  });

  if (isLoading || memberLoading) return <LoadingScreen />;
  if (!community) return null;

  const isOwner = community.owner_id === user?.id;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <View style={styles.bannerWrap}>
        <Banner uri={community.banner_url} height={160} />
        <View style={[styles.avatarWrap, { borderColor: colors.background }]}>
          <Avatar uri={community.avatar_url} name={community.name} size={80} />
        </View>
      </View>

      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text }]}>{community.name}</Text>
        <Text style={[styles.slug, { color: colors.textSecondary }]}>@{community.slug}</Text>
        {community.description ? <Text style={[styles.desc, { color: colors.text }]}>{community.description}</Text> : null}

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Ionicons name="people" size={16} color={colors.primary} />
            <Text style={[styles.statText, { color: colors.textSecondary }]}>{community.member_count} members</Text>
          </View>
          <View style={styles.stat}>
            <Ionicons name="earth" size={16} color={colors.primary} />
            <Text style={[styles.statText, { color: colors.textSecondary }]}>{community.visibility}</Text>
          </View>
        </View>
      </View>

      <View style={styles.actions}>
        {isOwner ? (
          <Button title="Edit Community" onPress={() => router.push(`/community/edit/${community.id}`)} />
        ) : isMember ? (
          <Button title="Joined" variant="secondary" disabled />
        ) : (
          <Button
            title={community.join_policy === 'approval' ? 'Request to Join' : 'Join Community'}
            onPress={() => joinMutation.mutate()}
            loading={joinMutation.isPending}
          />
        )}
      </View>

      {isOwner && joinRequests.length > 0 ? (
        <Card style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Join requests ({joinRequests.length})</Text>
          {joinRequests.map((req) => (
            <View key={req.id} style={[styles.requestRow, { borderBottomColor: colors.border }]}>
              <Text style={{ color: colors.text, flex: 1 }}>{req.profiles?.display_name ?? 'Student'}</Text>
              <Button title="Approve" onPress={() => approveMutation.mutate(req.id)} style={styles.smallBtn} />
              <Button title="Reject" variant="ghost" onPress={() => rejectJoinRequest(req.id).then(() => queryClient.invalidateQueries({ queryKey: ['community-join-requests', id] }))} />
            </View>
          ))}
        </Card>
      ) : null}

      <View style={styles.tabs}>
        {(['posts', 'about'] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}>
            <Text style={{ color: tab === t ? colors.primary : colors.textMuted, fontWeight: '700' }}>
              {t === 'posts' ? 'Posts' : 'About'}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'posts' ? (
        posts.length === 0 ? (
          <Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: Spacing.lg }}>No community updates yet</Text>
        ) : (
          <View style={{ paddingHorizontal: Spacing.md }}>
            {posts.map((p) => (
              <Card key={p.id}>
                <Text style={{ color: colors.text }}>{p.caption ?? 'Post'}</Text>
              </Card>
            ))}
          </View>
        )
      ) : (
        <Card style={styles.section}>
          <ProfileInfoRow icon="school-outline" label="School" value={community.schools?.name ?? 'Cross-school (all schools)'} />
          <ProfileInfoRow icon="lock-open-outline" label="Join policy" value={community.join_policy} />
          <ProfileInfoRow icon="eye-outline" label="Visibility" value={community.visibility} />
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: Spacing.xl },
  bannerWrap: { position: 'relative', marginBottom: 48 },
  avatarWrap: { position: 'absolute', bottom: -40, left: Spacing.lg, borderWidth: 4, borderRadius: Radius.full },
  info: { paddingHorizontal: Spacing.lg, marginTop: Spacing.sm },
  name: { fontSize: FontSize.xl, fontWeight: '800' },
  slug: { fontSize: FontSize.sm, marginTop: 2 },
  desc: { fontSize: FontSize.md, marginTop: Spacing.sm, lineHeight: 22 },
  stats: { flexDirection: 'row', gap: Spacing.lg, marginTop: Spacing.md },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statText: { fontSize: FontSize.sm, fontWeight: '500' },
  actions: { paddingHorizontal: Spacing.lg, marginTop: Spacing.md, gap: Spacing.sm },
  section: { marginHorizontal: Spacing.md, marginTop: Spacing.md },
  sectionTitle: { fontSize: FontSize.sm, fontWeight: '700', textTransform: 'uppercase', marginBottom: Spacing.sm },
  requestRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm, borderBottomWidth: 1 },
  smallBtn: { minHeight: 36, paddingVertical: 4 },
  tabs: { flexDirection: 'row', marginTop: Spacing.lg, paddingHorizontal: Spacing.lg },
  tab: { flex: 1, alignItems: 'center', paddingVertical: Spacing.sm },
});
