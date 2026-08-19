export type AnnouncementCategory = 'feature_feedback' | 'app_problems' | 'other';
export type AnnouncementStatus = 'draft' | 'active' | 'closed';

export type AdminAnnouncement = {
  id: string;
  created_by: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  status: AnnouncementStatus;
  allow_replies: boolean;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  reply_count?: number;
};

export type AnnouncementReply = {
  id: string;
  announcement_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles?: {
    display_name: string | null;
    username: string | null;
    avatar_url: string | null;
  } | null;
};

export type AccountAppeal = {
  id: string;
  user_id: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  profiles?: {
    display_name: string | null;
    username: string | null;
    account_status: string;
    ban_reason: string | null;
    banned_until: string | null;
  } | null;
};

export const ANNOUNCEMENT_CATEGORY_LABELS: Record<AnnouncementCategory, string> = {
  feature_feedback: 'New feature feedback',
  app_problems: 'App problems',
  other: 'Other',
};
