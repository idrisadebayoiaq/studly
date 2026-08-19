import { supabase } from '@/lib/supabase';
import { moderateTextLocally } from '@/services/moderation';
import type { ConversationMember, ConversationPreview, Message } from '@/types/chat';
import type { Profile } from '@/types/database';
import { deleteEntityAndMedia } from '@/services/mediaCleanup';
import { fetchDirectoryProfiles } from '@/services/directory';

const MESSAGE_SELECT = `
  *,
  message_media (*),
  message_reactions (*),
  message_receipts (*)
`;

async function attachMessageProfiles(messages: Message[]): Promise<Message[]> {
  if (!messages.length) return messages;
  const ids = [...new Set(messages.map((m) => m.sender_id).filter(Boolean))];
  const profiles = await fetchDirectoryProfiles(ids);
  const map = new Map(profiles.map((p) => [p.id, p]));
  return messages.map((m) => ({
    ...m,
    profiles: map.get(m.sender_id) ?? null,
  }));
}

export async function getOrCreateDirectConversation(userId: string, otherUserId: string) {
  const { data: blocked } = await supabase
    .from('blocked_users')
    .select('blocker_id')
    .or(
      `and(blocker_id.eq.${userId},blocked_id.eq.${otherUserId}),and(blocker_id.eq.${otherUserId},blocked_id.eq.${userId})`
    )
    .limit(1);
  if (blocked?.length) {
    throw new Error('You cannot message this user.');
  }

  const { data, error } = await supabase.rpc('get_or_create_direct_conversation', {
    user_a: userId,
    user_b: otherUserId,
  });
  if (error) throw error;
  return data as string;
}

export async function createGroupConversation(
  creatorId: string,
  title: string,
  memberIds: string[]
) {
  const uniqueMembers = [...new Set(memberIds.filter((id) => id !== creatorId))];

  const { data: conv, error } = await supabase
    .from('conversations')
    .insert({ type: 'group', title, created_by: creatorId })
    .select()
    .single();
  if (error) throw error;

  const rows = [
    { conversation_id: conv.id, user_id: creatorId, role: 'admin' as const },
    ...uniqueMembers.map((id) => ({
      conversation_id: conv.id,
      user_id: id,
      role: 'member' as const,
    })),
  ];

  const { error: memberError } = await supabase.from('conversation_members').insert(rows);
  if (memberError) throw memberError;

  return conv.id as string;
}

export async function fetchConversations(userId: string): Promise<ConversationPreview[]> {
  const { data: summaries, error: sumError } = await supabase.rpc('get_conversation_summaries', {
    p_user_id: userId,
  });
  if (sumError) throw sumError;
  if (!summaries?.length) return [];

  const convIds = summaries.map((s: { conversation_id: string }) => s.conversation_id);

  const [{ data: conversations, error: convError }, { data: members, error: membersError }] =
    await Promise.all([
      supabase
        .from('conversations')
        .select('id, type, title, avatar_url, created_by, community_id, last_message_at, created_at, updated_at')
        .in('id', convIds),
      supabase
        .from('conversation_members')
        .select(
          'id, conversation_id, user_id, role, last_read_at, joined_at, is_pinned, is_archived, is_muted, draft_text'
        )
        .in('conversation_id', convIds),
    ]);
  if (convError) throw convError;
  if (membersError) throw membersError;

  const memberProfiles = await fetchDirectoryProfiles(
    [...new Set((members ?? []).map((m) => m.user_id))]
  );
  const profileMap = new Map(memberProfiles.map((p) => [p.id, p]));
  const membersWithProfiles: ConversationMember[] = (members ?? []).map((m) => ({
    id: m.id,
    conversation_id: m.conversation_id,
    user_id: m.user_id,
    role: m.role === 'admin' ? 'admin' : 'member',
    last_read_at: m.last_read_at,
    joined_at: m.joined_at ?? m.last_read_at ?? new Date().toISOString(),
    is_pinned: m.is_pinned,
    is_archived: m.is_archived,
    is_muted: m.is_muted,
    draft_text: m.draft_text,
    profiles: profileMap.get(m.user_id) ?? null,
  }));

  const summaryMap = new Map(
    (summaries as Array<Record<string, unknown>>).map((s) => [s.conversation_id as string, s])
  );
  const membersByConv = new Map<string, typeof membersWithProfiles>();
  for (const m of membersWithProfiles) {
    const list = membersByConv.get(m.conversation_id) ?? [];
    list.push(m);
    membersByConv.set(m.conversation_id, list);
  }

  const { data: typingRows } = await supabase
    .from('conversation_typing')
    .select('conversation_id, user_id, is_typing, is_recording, updated_at')
    .in('conversation_id', convIds)
    .neq('user_id', userId);

  const typingMap = new Map<string, string>();
  for (const t of typingRows ?? []) {
    if (t.is_recording) typingMap.set(t.conversation_id, 'Recording…');
    else if (t.is_typing) typingMap.set(t.conversation_id, 'Typing…');
  }

  return (conversations ?? [])
    .map((conv): ConversationPreview => {
      const summary = summaryMap.get(conv.id) as Record<string, unknown> | undefined;
      const convMembers = membersByConv.get(conv.id) ?? [];
      const otherMember = convMembers.find((m) => m.user_id !== userId);
      const profile = otherMember?.profiles as Profile | undefined;
      const fallbackAt = conv.created_at ?? conv.updated_at ?? new Date().toISOString();
      const lastMessage = summary?.last_message_id
        ? ({
            id: summary.last_message_id,
            conversation_id: conv.id,
            sender_id: summary.last_message_sender_id,
            content: summary.last_message_content,
            message_type: summary.last_message_type,
            created_at: summary.last_message_at,
          } as Message)
        : null;

      return {
        id: conv.id,
        type: conv.type === 'group' ? 'group' : 'direct',
        title: conv.title,
        avatar_url: conv.avatar_url,
        created_by: conv.created_by,
        community_id: conv.community_id,
        last_message_at: conv.last_message_at ?? fallbackAt,
        created_at: conv.created_at ?? fallbackAt,
        updated_at: conv.updated_at ?? fallbackAt,
        members: convMembers,
        last_message: lastMessage,
        unread_count: Number(summary?.unread_count ?? 0),
        is_pinned: !!summary?.is_pinned,
        is_archived: !!summary?.is_archived,
        is_muted: !!summary?.is_muted,
        draft_text: (summary?.draft_text as string | null) ?? null,
        typing_preview: typingMap.get(conv.id) ?? null,
        display_name:
          conv.type === 'group'
            ? conv.title ?? 'Group chat'
            : profile?.display_name ?? profile?.username ?? 'Student',
        display_avatar: conv.type === 'group' ? conv.avatar_url : profile?.avatar_url ?? null,
      };
    })
    .sort((a, b) => {
      if (!!a.is_pinned !== !!b.is_pinned) return a.is_pinned ? -1 : 1;
      return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime();
    });
}

export async function fetchMessages(conversationId: string, limit = 50, before?: string) {
  let query = supabase
    .from('messages')
    .select(MESSAGE_SELECT)
    .eq('conversation_id', conversationId)
    .eq('deleted_for_everyone', false)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (before) query = query.lt('created_at', before);

  const { data, error } = await query;
  if (error) throw error;
  const withProfiles = await attachMessageProfiles((data ?? []) as Message[]);
  return withProfiles.reverse();
}

export async function sendMessage(
  conversationId: string,
  senderId: string,
  content: string,
  messageType: 'text' | 'image' | 'video' | 'audio' | 'file' = 'text',
  mediaUrl?: string,
  mediaAssetId?: string,
  replyToId?: string
) {
  if (content.trim()) {
    const check = moderateTextLocally(content);
    if (!check.allowed) throw new Error(check.reason ?? 'Message not allowed');
  }

  const dbType = messageType === 'video' ? 'video' : messageType;

  const { data: msgId, error } = await supabase.rpc('send_chat_message', {
    p_conversation_id: conversationId,
    p_content: content.trim() || undefined,
    p_message_type: dbType,
    ...(replyToId ? { p_reply_to_id: replyToId } : {}),
  });
  if (error) throw error;

  if (mediaUrl && (messageType === 'image' || messageType === 'video' || messageType === 'audio')) {
    await supabase.from('message_media').insert({
      message_id: msgId,
      media_url: mediaUrl,
      media_type: messageType === 'video' ? 'video' : messageType === 'audio' ? 'audio' : 'image',
      media_asset_id: mediaAssetId ?? null,
    });
    if (mediaAssetId) {
      await supabase
        .from('media_assets')
        .update({ status: 'attached', updated_at: new Date().toISOString() })
        .eq('id', mediaAssetId);
    }
  }

  const { data, error: fetchError } = await supabase
    .from('messages')
    .select(MESSAGE_SELECT)
    .eq('id', msgId)
    .single();
  if (fetchError) throw fetchError;

  const { data: members } = await supabase
    .from('conversation_members')
    .select('user_id, is_muted')
    .eq('conversation_id', conversationId)
    .neq('user_id', senderId);

  for (const m of members ?? []) {
    if (m.is_muted) continue;
    await supabase.functions.invoke('send-push', {
      body: {
        user_id: m.user_id,
        title: 'New message',
        body: content.trim().slice(0, 80) || 'Sent a media message',
        data: { type: 'chat', conversation_id: conversationId, message_id: msgId },
      },
    });
  }

  return (await attachMessageProfiles([data as Message]))[0]!;
}

export async function markConversationRead(conversationId: string, _userId: string) {
  await supabase.rpc('mark_messages_read', { p_conversation_id: conversationId });
}

export async function setTypingState(
  conversationId: string,
  userId: string,
  isTyping: boolean,
  isRecording = false
) {
  await supabase.from('conversation_typing').upsert(
    {
      conversation_id: conversationId,
      user_id: userId,
      is_typing: isTyping,
      is_recording: isRecording,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'conversation_id,user_id' }
  );
}

export async function updateConversationPrefs(
  conversationId: string,
  userId: string,
  patch: { is_pinned?: boolean; is_archived?: boolean; is_muted?: boolean; draft_text?: string | null }
) {
  const { error } = await supabase
    .from('conversation_members')
    .update(patch)
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function fetchConversationMembers(conversationId: string) {
  const { data, error } = await supabase
    .from('conversation_members')
    .select(
      'id, conversation_id, user_id, role, last_read_at, joined_at, is_pinned, is_archived, is_muted, draft_text'
    )
    .eq('conversation_id', conversationId);
  if (error) throw error;
  const profiles = await fetchDirectoryProfiles([
    ...new Set((data ?? []).map((m) => m.user_id)),
  ]);
  const map = new Map(profiles.map((p) => [p.id, p]));
  return (data ?? []).map((m) => ({
    ...m,
    profiles: map.get(m.user_id) ?? null,
  }));
}

export async function fetchConversationMeta(conversationId: string, currentUserId: string) {
  const { data: conv, error } = await supabase
    .from('conversations')
    .select('id, type, title, avatar_url, created_by, community_id, last_message_at, created_at, updated_at')
    .eq('id', conversationId)
    .single();
  if (error) throw error;

  const members = await fetchConversationMembers(conversationId);
  const other = (members ?? []).find((m) => m.user_id !== currentUserId);
  const otherProfile = (other?.profiles as Profile | undefined) ?? null;

  return {
    conversation: conv as {
      id: string;
      type: 'direct' | 'group';
      title: string | null;
      avatar_url: string | null;
    },
    otherProfile,
    members: members ?? [],
  };
}

export async function removeGroupMember(conversationId: string, memberId: string) {
  const { error } = await supabase
    .from('conversation_members')
    .delete()
    .eq('conversation_id', conversationId)
    .eq('user_id', memberId);
  if (error) throw error;
}

export async function addGroupMember(conversationId: string, memberId: string) {
  const { error } = await supabase.from('conversation_members').insert({
    conversation_id: conversationId,
    user_id: memberId,
    role: 'member',
  });
  if (error) throw error;
}

export async function toggleReaction(messageId: string, userId: string, emoji: string) {
  const { data: existing } = await supabase
    .from('message_reactions')
    .select('id')
    .eq('message_id', messageId)
    .eq('user_id', userId)
    .eq('emoji', emoji)
    .maybeSingle();

  if (existing) {
    await supabase.from('message_reactions').delete().eq('id', existing.id);
  } else {
    await supabase.from('message_reactions').insert({ message_id: messageId, user_id: userId, emoji });
  }
}

export async function deleteMessageForMe(messageId: string, userId: string) {
  await supabase.from('message_user_deletions').upsert(
    { message_id: messageId, user_id: userId },
    { onConflict: 'message_id,user_id' }
  );
}

export async function deleteMessageForEveryone(messageId: string) {
  await deleteEntityAndMedia('message', messageId);
}

export async function editMessage(messageId: string, content: string) {
  const check = moderateTextLocally(content);
  if (!check.allowed) throw new Error(check.reason ?? 'Message not allowed');
  const { error } = await supabase
    .from('messages')
    .update({ content: content.trim(), edited_at: new Date().toISOString() })
    .eq('id', messageId);
  if (error) throw error;
}

export async function reportMessage(reporterId: string, messageId: string, reason: string) {
  const { error } = await supabase.rpc('submit_content_report', {
    p_reason: reason,
    p_message_id: messageId,
  });
  if (error) throw error;
}
