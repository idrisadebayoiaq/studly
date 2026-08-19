import type { Profile } from './database';

export type ConversationType = 'direct' | 'group';

export type Conversation = {
  id: string;
  type: ConversationType;
  title: string | null;
  avatar_url: string | null;
  created_by: string | null;
  community_id: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
};

export type ConversationMember = {
  id: string;
  conversation_id: string;
  user_id: string;
  role: 'admin' | 'member';
  last_read_at: string | null;
  joined_at: string;
  is_pinned?: boolean;
  is_archived?: boolean;
  is_muted?: boolean;
  draft_text?: string | null;
  profiles?: Profile | null;
};

export type MessageType = 'text' | 'image' | 'video' | 'file' | 'audio' | 'system';

export type DeliveryStatus = 'pending' | 'sent' | 'delivered' | 'read';

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  message_type: MessageType;
  reply_to_id: string | null;
  forward_from_id?: string | null;
  edited_at?: string | null;
  deleted_at?: string | null;
  deleted_for_everyone?: boolean;
  delivery_status?: DeliveryStatus;
  created_at: string;
  updated_at: string;
  profiles?: Profile | null;
  message_media?: MessageMedia[];
  message_reactions?: MessageReaction[];
  message_receipts?: MessageReceipt[];
  reply_to?: Message | null;
};

export type MessageReceipt = {
  id: string;
  message_id: string;
  user_id: string;
  delivered_at: string | null;
  read_at: string | null;
};

export type MessageMedia = {
  id: string;
  message_id: string;
  media_url: string;
  media_type: 'image' | 'video' | 'file' | 'audio';
  media_asset_id?: string | null;
  file_name: string | null;
  duration_ms?: number | null;
};

export type MessageReaction = {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
};

export type ConversationPreview = Conversation & {
  members: ConversationMember[];
  last_message?: Message | null;
  unread_count: number;
  display_name: string;
  display_avatar: string | null;
  is_pinned?: boolean;
  is_archived?: boolean;
  is_muted?: boolean;
  draft_text?: string | null;
  typing_preview?: string | null;
};
