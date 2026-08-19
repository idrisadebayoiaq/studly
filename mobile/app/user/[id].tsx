import { ScrollView, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { useConfirmDialog } from '@/contexts/ConfirmDialogContext';
import {
  blockUser,
  fetchProfileById,
  fetchProfileFieldVisibility,
} from '@/services/social';
import { getOrCreateDirectConversation } from '@/services/chat';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { ProfileAbout } from '@/components/profile/ProfileAbout';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { Spacing } from '@/constants/theme';

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const { success, error: showError } = useActionMessage();
  const { confirm } = useConfirmDialog();
  const isOwn = user?.id === id;

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile', id],
    queryFn: () => fetchProfileById(id!),
    enabled: !!id,
  });

  const { data: visibility } = useQuery({
    queryKey: ['profile-visibility', id],
    queryFn: () => fetchProfileFieldVisibility(id!),
    enabled: !!id && !isOwn,
  });

  const messageMutation = useMutation({
    mutationFn: () => getOrCreateDirectConversation(user!.id, id!),
    onSuccess: (convId) => router.push(`/chat/${convId}`),
    onError: (e: Error) => showError('Message failed', e.message),
  });

  if (isLoading) return <LoadingScreen />;
  if (!profile) return null;

  const showBio = isOwn || visibility?.show_bio !== false;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <ProfileHeader
        profile={profile}
        isOwn={isOwn}
        onMessage={() => messageMutation.mutate()}
        messageLoading={messageMutation.isPending}
        canViewProfile={true}
        showBio={showBio}
        onMore={() =>
          confirm({
            title: 'Profile actions',
            message: 'Choose an action for this student',
            icon: 'ellipsis-horizontal',
            confirmLabel: 'Block',
            destructive: true,
            onConfirm: () =>
              blockUser(user!.id, id!).then(() => {
                success('Blocked', 'This user has been blocked');
                router.back();
              }),
          })
        }
      />
      <ProfileAbout profile={profile} visibility={visibility ?? {}} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    paddingBottom: Spacing.xl,
  },
});
