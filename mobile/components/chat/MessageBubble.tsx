import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { Avatar } from '@/components/ui/Avatar';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import type { Message } from '@/types/chat';

type Props = {
  message: Message;
  isOwn: boolean;
  showAuthor?: boolean;
  onLongPress?: () => void;
  onReplyPreviewPress?: () => void;
};

function receiptIcon(status?: string) {
  if (status === 'read') return 'checkmark-done';
  if (status === 'delivered') return 'checkmark-done-outline';
  return 'checkmark';
}

export function MessageBubble({
  message,
  isOwn,
  showAuthor,
  onLongPress,
}: Props) {
  const { colors } = useTheme();
  const author = message.profiles;
  const deleted = message.deleted_for_everyone;
  const bubbleBg = isOwn ? colors.primary : colors.surface;
  const textColor = isOwn ? colors.onPrimary : colors.text;
  const mutedColor = isOwn ? 'rgba(255,255,255,0.75)' : colors.textMuted;

  return (
    <Pressable
      onLongPress={onLongPress}
      style={[styles.wrap, isOwn ? styles.ownWrap : styles.otherWrap]}>
      {!isOwn && showAuthor ? (
        <Avatar uri={author?.avatar_url} name={author?.display_name} size={28} />
      ) : !isOwn ? (
        <View style={{ width: 28 }} />
      ) : null}
      <View
        style={[
          styles.bubble,
          isOwn ? styles.ownBubble : styles.otherBubble,
          { backgroundColor: bubbleBg, borderColor: isOwn ? 'transparent' : colors.border },
        ]}>
        {!isOwn && showAuthor ? (
          <Text style={[styles.author, { color: colors.primary }]}>{author?.display_name ?? 'Student'}</Text>
        ) : null}
        {message.forward_from_id ? (
          <Text style={[styles.label, { color: mutedColor }]}>Forwarded</Text>
        ) : null}
        {deleted ? (
          <View style={styles.deletedRow}>
            <Ionicons name="ban-outline" size={14} color={mutedColor} />
            <Text style={[styles.deletedText, { color: mutedColor }]}>This message was deleted</Text>
          </View>
        ) : (
          <>
            {message.message_type === 'image' && message.message_media?.[0] ? (
              <Image source={{ uri: message.message_media[0].media_url }} style={styles.image} contentFit="cover" />
            ) : null}
            {message.message_type === 'video' && message.message_media?.[0] ? (
              <View>
                <Image source={{ uri: message.message_media[0].media_url }} style={styles.image} contentFit="cover" />
                <View style={styles.playOverlay}>
                  <Ionicons name="play" size={28} color="#fff" />
                </View>
              </View>
            ) : null}
            {message.message_type === 'audio' ? (
              <View style={styles.audioRow}>
                <Ionicons name="mic" size={18} color={textColor} />
                <Text style={{ color: textColor, fontSize: FontSize.sm }}>Voice message</Text>
              </View>
            ) : null}
            {message.content ? (
              <Text style={[styles.text, { color: textColor }]}>{message.content}</Text>
            ) : null}
          </>
        )}
        {message.message_reactions?.length ? (
          <View style={[styles.reactions, { backgroundColor: colors.surface }]}>
            {message.message_reactions.map((r) => (
              <Text key={r.id} style={styles.reaction}>
                {r.emoji}
              </Text>
            ))}
          </View>
        ) : null}
        <View style={styles.footer}>
          {message.edited_at ? <Text style={[styles.meta, { color: mutedColor }]}>Edited · </Text> : null}
          <Text style={[styles.meta, { color: mutedColor }]}>
            {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
          {isOwn ? (
            <Ionicons
              name={receiptIcon(message.delivery_status)}
              size={14}
              color={message.delivery_status === 'read' ? colors.onPrimary : mutedColor}
              style={{ marginLeft: 4 }}
            />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.xs, maxWidth: '88%' },
  ownWrap: { alignSelf: 'flex-end' },
  otherWrap: { alignSelf: 'flex-start' },
  bubble: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, gap: 4, maxWidth: '100%' },
  ownBubble: { borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg, borderBottomLeftRadius: Radius.lg, borderBottomRightRadius: 4 },
  otherBubble: { borderWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: Radius.lg, borderTopRightRadius: Radius.lg, borderBottomRightRadius: Radius.lg, borderBottomLeftRadius: 4 },
  author: { fontSize: FontSize.xs, fontWeight: '700', marginBottom: 2 },
  label: { fontSize: FontSize.xs, fontStyle: 'italic' },
  text: { fontSize: FontSize.md, lineHeight: 21 },
  image: { width: 220, height: 160, borderRadius: Radius.md },
  playOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  audioRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minWidth: 120 },
  deletedRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  deletedText: { fontStyle: 'italic', fontSize: FontSize.sm },
  reactions: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 2,
  },
  reaction: { fontSize: 14 },
  footer: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', marginTop: 2 },
  meta: { fontSize: 10 },
});
