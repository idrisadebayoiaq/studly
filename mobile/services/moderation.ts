import { supabase } from '@/lib/supabase';

export type ModerationItem = {
  id: string;
  report_id: string | null;
  content_type: string;
  content_id: string | null;
  reporter_id: string | null;
  reason: string;
  status: string;
  created_at: string;
};

export async function isAdmin(userId: string) {
  const { data } = await supabase.from('admin_users').select('id').eq('user_id', userId).maybeSingle();
  return !!data;
}

export async function fetchModerationQueue() {
  const { data, error } = await supabase
    .from('moderation_queue')
    .select('id, report_id, content_type, content_id, reporter_id, reason, status, created_at')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data as ModerationItem[];
}

export async function resolveModerationItem(id: string, notes: string, dismiss = false) {
  const { error } = await supabase
    .from('moderation_queue')
    .update({
      status: dismiss ? 'dismissed' : 'resolved',
      resolution_notes: notes,
      resolved_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) throw error;
}

export async function submitContentReport(input: {
  reason: string;
  details?: string;
  postId?: string;
  messageId?: string;
  commentId?: string;
  userId?: string;
  discussionId?: string;
  mediaAssetId?: string;
}) {
  const { error } = await supabase.rpc('submit_content_report', {
    p_reason: input.reason,
    p_details: input.details,
    p_post_id: input.postId,
    p_message_id: input.messageId,
    p_comment_id: input.commentId,
    p_user_id: input.userId,
    p_discussion_id: input.discussionId,
    p_media_asset_id: input.mediaAssetId,
  });
  if (error) throw error;
}

export async function reviewMediaAsset(assetId: string, action: 'approve' | 'reject' | 'quarantine' | 'release', reason?: string) {
  const { error } = await supabase.rpc('review_media_asset', {
    p_media_asset_id: assetId,
    p_action: action,
    p_reason: reason,
  });
  if (error) throw error;
}

export async function logAdminAction(adminId: string, action: string, targetType?: string, targetId?: string) {
  await supabase.from('audit_logs').insert({
    admin_id: adminId,
    action,
    target_type: targetType,
    target_id: targetId,
  });
}

/** Basic client-side text check before posting */
const BLOCKED_PATTERNS = [
  /\b(kill yourself|kys)\b/i,
  /\b(n[i1]gg[ae]r)\b/i,
];

export function moderateTextLocally(text: string): { allowed: boolean; reason?: string } {
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(text)) {
      return { allowed: false, reason: 'Content violates community guidelines' };
    }
  }
  return { allowed: true };
}
