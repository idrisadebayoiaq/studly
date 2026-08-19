import type { Community } from './database';
import type { Profile } from './database';

export type PostVisibility = 'public' | 'followers' | 'friends' | 'private';
export type PostProcessingStatus = 'pending' | 'processing' | 'ready' | 'failed';

export type Post = {
  id: string;
  user_id: string;
  content: string | null;
  community_id: string | null;
  course_id: string | null;
  visibility: PostVisibility;
  like_count: number;
  comment_count: number;
  view_count?: number;
  reposted_by_me?: boolean;
  processing_status?: PostProcessingStatus;
  processing_error?: string | null;
  created_at: string;
  updated_at: string;
  profiles?: Profile | null;
  post_media?: PostMedia[];
  liked_by_me?: boolean;
  saved_by_me?: boolean;
  communities?: Community | null;
  post_sound?: PostSoundBinding | null;
};

export type PostMedia = {
  id: string;
  post_id: string;
  media_url: string;
  media_type: 'image' | 'video';
  media_asset_id?: string | null;
  width?: number | null;
  height?: number | null;
};

export type Comment = {
  id: string;
  post_id: string;
  user_id: string;
  parent_id: string | null;
  content: string;
  like_count: number;
  created_at: string;
  profiles?: Profile | null;
  liked_by_me?: boolean;
  replies?: Comment[];
  reply_count?: number;
};

export type Sound = {
  id: string;
  media_asset_id: string;
  owner_id: string | null;
  source_type: 'library' | 'user_import' | 'original';
  title: string;
  artist: string | null;
  description: string | null;
  duration_ms: number | null;
  attribution: string | null;
  moderation_status: 'pending' | 'approved' | 'rejected';
  use_count: number;
  created_at: string;
  media_assets?: { secure_url: string | null; duration: number | null } | null;
  favorited_by_me?: boolean;
};

export type PostSoundBinding = {
  id: string;
  post_id: string;
  sound_id: string;
  trim_start_ms: number;
  trim_end_ms: number | null;
  video_offset_ms: number;
  sound_volume: number;
  original_volume: number;
  attribution_snapshot?: Record<string, unknown> | null;
  sounds?: Sound | null;
};

export type SoundEditConfig = {
  soundId: string;
  trimStartMs: number;
  trimEndMs: number | null;
  videoOffsetMs: number;
  soundVolume: number;
  originalVolume: number;
};

export type Follow = {
  id: string;
  follower_id: string;
  following_id: string;
  created_at: string;
};

export type FriendRequest = {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: string;
  sender?: Profile;
  receiver?: Profile;
};

export type FeedTab = 'for_you' | 'following' | 'friends';
export type CommentSort = 'top' | 'new';

export type PostInput = {
  content: string;
  community_id?: string | null;
  visibility?: PostVisibility;
  media_urls?: { url: string; type: 'image' | 'video'; asset_id?: string }[];
  sound?: SoundEditConfig | null;
  compose_media?: boolean;
};

export type SavedPost = {
  id: string;
  post_id: string;
  created_at: string;
  posts?: Post;
};
