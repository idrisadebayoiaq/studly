import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { Avatar } from '@/components/ui/Avatar';
import { FontSize, Spacing } from '@/constants/theme';
import type { ConversationPreview } from '@/types/chat';

type Props = { conversation: ConversationPreview; currentUserId?: string };

function previewText(conversation: ConversationPreview, currentUserId?: string) {
  if (conversation.typing_preview) return conversation.typing_preview;
  const msg = conversation.last_message;
  if (!msg) return 'No messages yet';
  if (msg.deleted_for_everyone) return 'Message deleted';
  const prefix =
    conversation.type === 'group' && msg.sender_id !== currentUserId ? '' : msg.sender_id === currentUserId ? 'You: ' : '';
  if (msg.message_type === 'image') return `${prefix}📷 Photo`;
  if (msg.message_type === 'video') return `${prefix}🎬 Video`;
  if (msg.message_type === 'audio') return `${prefix}🎤 Voice note`;
  if (msg.message_type === 'file') return `${prefix}📎 File`;
  return `${prefix}${msg.content ?? ''}`;
}

export function ConversationRow({ conversation, currentUserId }: Props) {
  const { colors } = useTheme();
  const router = useRouter();
  const preview = previewText(conversation, currentUserId);
  const time = conversation.last_message_at ? formatTime(conversation.last_message_at) : '';

  return (
    <Pressable
      style={[styles.row, { borderBottomColor: colors.border, opacity: conversation.is_archived ? 0.65 : 1 }]}
      onPress={() => router.push(`/chat/${conversation.id}`)}
      onLongPress={() => {}}>
      <View>
        <Avatar uri={conversation.display_avatar} name={conversation.display_name} size={52} />
        {conversation.is_pinned ? (
          <View style={[styles.pin, { backgroundColor: colors.primary }]}>
            <Ionicons name="pin" size={10} color={colors.white} />
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <View style={styles.top}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {conversation.display_name}
          </Text>
          <View style={styles.metaRight}>
            {conversation.is_muted ? <Ionicons name="volume-mute" size={14} color={colors.textMuted} /> : null}
            <Text style={[styles.time, { color: colors.textMuted }]}>{time}</Text>
          </View>
        </View>
        <View style={styles.bottom}>
          <Text
            style={[
              styles.preview,
              {
                color: conversation.typing_preview ? colors.primary : colors.textSecondary,
                fontStyle: conversation.typing_preview ? 'italic' : 'normal',
              },
            ]}
            numberOfLines={1}>
            {preview}
          </Text>
          {conversation.unread_count > 0 ? (
            <View style={[styles.badge, { backgroundColor: colors.primary }]}>
              <Text style={[styles.badgeText, { color: colors.white }]}>
                {conversation.unread_count > 9 ? '9+' : conversation.unread_count}
              </Text>
            </View>
          ) : conversation.last_message?.sender_id === currentUserId ? (
            <Ionicons name="checkmark-done" size={16} color={colors.primary} />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

function formatTime(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.md, paddingVertical: Spacing.md, borderBottomWidth: 1 },
  pin: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, justifyContent: 'center' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { fontSize: FontSize.md, fontWeight: '700', flex: 1 },
  time: { fontSize: FontSize.xs },
  bottom: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: Spacing.sm },
  preview: { fontSize: FontSize.sm, flex: 1 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { fontSize: 11, fontWeight: '700' },
});
