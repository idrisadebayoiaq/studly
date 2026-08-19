import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { useConfirmDialog } from '@/contexts/ConfirmDialogContext';
import {
  fetchConversationMeta,
  fetchMessages,
  deleteMessageForEveryone,
  deleteMessageForMe,
  markConversationRead,
  reportMessage,
  sendMessage,
  setTypingState,
  toggleReaction,
} from '@/services/chat';
import { useChatMessages } from '@/hooks/useChatMessages';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { Avatar } from '@/components/ui/Avatar';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { KeyboardScreen } from '@/components/ui/KeyboardScreen';
import { pickImage, uploadChatMedia } from '@/lib/storage';
import { UploadProgress } from '@/components/ui/UploadProgress';
import { Radius, Spacing } from '@/constants/theme';

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors, fontSize: fs } = useTheme();
  const navigation = useNavigation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { success, error: showError } = useActionMessage();
  const { choose } = useConfirmDialog();
  const listRef = useRef<FlatList>(null);
  const [text, setText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const { data: meta } = useQuery({
    queryKey: ['conversation-meta', id, user?.id],
    queryFn: () => fetchConversationMeta(id!, user!.id),
    enabled: !!id && !!user,
  });

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ['messages', id],
    queryFn: () => fetchMessages(id!),
    enabled: !!id,
  });

  useChatMessages(id, user?.id);

  useQuery({
    queryKey: ['mark-read', id],
    queryFn: () => markConversationRead(id!, user!.id),
    enabled: !!id && !!user,
  });

  const isGroup = meta?.conversation.type === 'group';
  const title = isGroup
    ? meta?.conversation.title ?? 'Group chat'
    : meta?.otherProfile?.display_name ?? meta?.otherProfile?.username ?? 'Chat';
  const subtitle = isGroup
    ? `${meta?.members.length ?? 0} members`
    : meta?.otherProfile?.username
      ? `@${meta.otherProfile.username}`
      : 'Tap to view profile';
  const avatarUri = isGroup ? meta?.conversation.avatar_url : meta?.otherProfile?.avatar_url;

  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <Pressable
          onPress={() => {
            if (isGroup) {
              router.push(`/chat/group/${id}` as never);
              return;
            }
            if (meta?.otherProfile?.id) router.push(`/user/${meta.otherProfile.id}` as never);
          }}
          style={styles.headerTap}
          disabled={!isGroup && !meta?.otherProfile?.id}>
          <Avatar uri={avatarUri} name={title} size={36} />
          <View style={{ flexShrink: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: fs.md }} numberOfLines={1}>
              {title}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: fs.xs }} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
        </Pressable>
      ),
      title: title,
    });
  }, [navigation, colors, fs, title, subtitle, avatarUri, isGroup, meta?.otherProfile?.id, id, router]);

  useEffect(() => {
    if (!messages.length) return;
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: false }));
  }, [messages.length]);

  // Keep latest message visible when the soft keyboard opens.
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }))
    );
    return () => show.remove();
  }, []);

  const sendMutation = useMutation({
    mutationFn: () => sendMessage(id!, user!.id, text),
    onSuccess: () => {
      setText('');
      queryClient.invalidateQueries({ queryKey: ['messages', id] });
      queryClient.invalidateQueries({ queryKey: ['conversations', user?.id] });
    },
    onError: (e: Error) => showError('Send failed', e.message),
  });

  useEffect(() => {
    if (!id || !user || !text.trim()) return;
    const t = setTimeout(() => setTypingState(id, user.id, true), 300);
    return () => {
      clearTimeout(t);
      setTypingState(id, user.id, false).catch(() => {});
    };
  }, [text, id, user]);

  const imageMutation = useMutation({
    mutationFn: async () => {
      const asset = await pickImage([4, 3], { allowsEditing: false });
      if (!asset) return;
      setUploading(true);
      setUploadStatus('uploading');
      setUploadProgress(0.2);
      setUploadError(null);
      const uploaded = await uploadChatMedia(user!.id, asset.uri, id!, 'image');
      setUploadProgress(1);
      setUploadStatus('success');
      return sendMessage(id!, user!.id, '', 'image', uploaded.url, uploaded.asset.id);
    },
    onSuccess: () => {
      setUploading(false);
      queryClient.invalidateQueries({ queryKey: ['messages', id] });
      queryClient.invalidateQueries({ queryKey: ['conversations', user?.id] });
    },
    onError: (e: Error) => {
      setUploading(false);
      setUploadStatus('error');
      setUploadError(e.message);
      showError('Upload failed', e.message);
    },
  });

  if (isLoading) return <LoadingScreen />;

  return (
    <KeyboardScreen style={{ backgroundColor: colors.background }} extraOffset={8}>
      <FlatList
        style={styles.responsiveColumn}
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.list,
          messages.length === 0 && styles.emptyList,
          { flexGrow: 1 },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Ionicons name="chatbubbles-outline" size={40} color={colors.textMuted} />
            <Text style={{ color: colors.textMuted, marginTop: Spacing.sm, textAlign: 'center' }}>
              Say hello — start the conversation
            </Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const prev = messages[index - 1];
          const showAuthor = isGroup && item.sender_id !== user?.id && item.sender_id !== prev?.sender_id;
          return (
            <MessageBubble
              message={item}
              isOwn={item.sender_id === user?.id}
              showAuthor={showAuthor}
              onLongPress={() =>
                choose({
                  title: 'Message actions',
                  icon: 'chatbubble-ellipses',
                  options: [
                    {
                      label: 'React 👍',
                      onPress: () =>
                        toggleReaction(item.id, user!.id, '👍').then(() =>
                          queryClient.invalidateQueries({ queryKey: ['messages', id] })
                        ),
                    },
                    {
                      label: 'Delete for me',
                      onPress: () =>
                        deleteMessageForMe(item.id, user!.id)
                          .then(() => queryClient.invalidateQueries({ queryKey: ['messages', id] }))
                          .then(() => success('Message removed')),
                      variant: 'destructive',
                    },
                    ...(item.sender_id === user?.id
                      ? [
                          {
                            label: 'Delete for everyone',
                            onPress: () =>
                              deleteMessageForEveryone(item.id)
                                .then(() =>
                                  queryClient.invalidateQueries({ queryKey: ['messages', id] })
                                )
                                .then(() =>
                                  success(
                                    'Message deleted',
                                    'Attached media was removed from storage.'
                                  )
                                )
                                .catch((deleteError: Error) =>
                                  showError('Delete failed', deleteError.message)
                                ),
                            variant: 'destructive' as const,
                          },
                        ]
                      : [
                          {
                            label: 'Report',
                            onPress: () =>
                              reportMessage(user!.id, item.id, 'inappropriate').then(() =>
                                success('Reported')
                              ),
                            variant: 'destructive' as const,
                          },
                        ]),
                  ],
                })
              }
            />
          );
        }}
      />

      <View style={{ paddingHorizontal: Spacing.sm }}>
        <UploadProgress
          progress={uploadProgress}
          status={uploadStatus}
          error={uploadError}
          onRetry={() => imageMutation.mutate()}
        />
      </View>

      <View
        style={[
          styles.inputBar,
          styles.responsiveColumn,
          {
            borderTopColor: colors.border,
            backgroundColor: colors.surface,
            paddingBottom: Math.max(insets.bottom, Spacing.sm),
          },
        ]}>
        <Pressable
          onPress={() => imageMutation.mutate()}
          disabled={uploading}
          style={[styles.iconBtn, { backgroundColor: colors.surfaceSecondary }]}>
          <Ionicons name="image-outline" size={22} color={colors.primary} />
        </Pressable>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Type a message..."
          placeholderTextColor={colors.textMuted}
          style={[
            styles.composer,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              color: colors.text,
              fontSize: fs.md,
            },
          ]}
          multiline
          maxLength={4000}
          onSubmitEditing={() => text.trim() && sendMutation.mutate()}
        />
        <Pressable
          onPress={() => text.trim() && sendMutation.mutate()}
          disabled={!text.trim() || sendMutation.isPending}
          style={[
            styles.sendBtn,
            { backgroundColor: colors.primary, opacity: text.trim() ? 1 : 0.4 },
          ]}>
          <Ionicons name="send" size={18} color={colors.background} />
        </Pressable>
      </View>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  headerTap: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, maxWidth: 260 },
  responsiveColumn: { width: '100%', maxWidth: 900, alignSelf: 'center' },
  list: { padding: Spacing.md, paddingBottom: Spacing.sm, gap: Spacing.xs },
  emptyList: { justifyContent: 'center' },
  emptyWrap: { alignItems: 'center', paddingVertical: Spacing.xl },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composer: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
