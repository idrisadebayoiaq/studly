import { supabase } from '@/lib/supabase';
import { logAdminAction } from '@/services/moderation';

export type ContentType =
  | 'post'
  | 'comment'
  | 'message'
  | 'community'
  | 'conversation'
  | 'post_media'
  | 'message_media';

const CONTENT_TABLE = {
  post: 'posts',
  comment: 'post_comments',
  message: 'messages',
  community: 'communities',
  conversation: 'conversations',
  post_media: 'post_media',
  message_media: 'message_media',
} as const satisfies Record<ContentType, 'posts' | 'post_comments' | 'messages' | 'communities' | 'conversations' | 'post_media' | 'message_media'>;

export async function adminRemoveContent(adminId: string, type: ContentType, contentId: string) {
  const table = CONTENT_TABLE[type];
  const { error } = await supabase.from(table).delete().eq('id', contentId);
  if (error) throw error;
  await logAdminAction(adminId, `remove_${type}`, type, contentId);
}

export async function adminBanUser(
  adminId: string,
  userId: string,
  reason: string,
  options?: { temporaryDays?: number; restricted?: boolean }
) {
  const until = options?.temporaryDays
    ? new Date(Date.now() + options.temporaryDays * 24 * 60 * 60 * 1000).toISOString()
    : null;

  const { error } = await supabase
    .from('profiles')
    .update({
      account_status: options?.restricted ? 'restricted' : 'suspended',
      ban_reason: reason.trim(),
      banned_until: until,
    })
    .eq('id', userId);
  if (error) throw error;

  await logAdminAction(adminId, options?.temporaryDays ? 'temp_ban_user' : 'ban_user', 'profile', userId);

  await supabase.from('notifications').insert({
    user_id: userId,
    type: 'account',
    title: 'Account action taken',
    body: options?.temporaryDays
      ? `Your account was temporarily restricted for ${options.temporaryDays} day(s). Reason: ${reason}`
      : `Your account was suspended. Reason: ${reason}. You may submit an appeal in Settings.`,
    data: { action: 'suspended' },
  });
}

export async function adminRestoreUser(adminId: string, userId: string) {
  const { error } = await supabase
    .from('profiles')
    .update({ account_status: 'active', ban_reason: null, banned_until: null })
    .eq('id', userId);
  if (error) throw error;
  await logAdminAction(adminId, 'restore_user', 'profile', userId);

  await supabase.from('notifications').insert({
    user_id: userId,
    type: 'account',
    title: 'Account restored',
    body: 'Your Studly account is active again. Welcome back!',
    data: { action: 'restored' },
  });
}

export async function adminDeleteReportedContentFromReport(
  adminId: string,
  report: {
    reported_post_id?: string | null;
    reported_comment_id?: string | null;
    reported_message_id?: string | null;
    reported_user_id?: string | null;
  }
) {
  if (report.reported_post_id) await adminRemoveContent(adminId, 'post', report.reported_post_id);
  if (report.reported_comment_id) await adminRemoveContent(adminId, 'comment', report.reported_comment_id);
  if (report.reported_message_id) await adminRemoveContent(adminId, 'message', report.reported_message_id);
}

export async function fetchReportWithContext(reportId: string) {
  const { data: report, error } = await supabase
    .from('reports')
    .select(
      'id, reporter_id, reported_user_id, reported_post_id, reported_comment_id, reported_message_id, reported_academic_discussion_id, reported_media_asset_id, reason, details, status, created_at'
    )
    .eq('id', reportId)
    .single();
  if (error) throw error;

  let contentPreview: string | null = null;
  let contentType: ContentType | null = null;
  let contentId: string | null = null;

  if (report.reported_post_id) {
    contentType = 'post';
    contentId = report.reported_post_id;
    const { data } = await supabase.from('posts').select('content').eq('id', report.reported_post_id).maybeSingle();
    contentPreview = data?.content ?? '[Post removed or unavailable]';
  } else if (report.reported_comment_id) {
    contentType = 'comment';
    contentId = report.reported_comment_id;
    const { data } = await supabase.from('post_comments').select('content').eq('id', report.reported_comment_id).maybeSingle();
    contentPreview = data?.content ?? '[Comment removed or unavailable]';
  } else if (report.reported_message_id) {
    contentType = 'message';
    contentId = report.reported_message_id;
    const { data } = await supabase.from('messages').select('content').eq('id', report.reported_message_id).maybeSingle();
    contentPreview = data?.content ?? '[Message removed or unavailable]';
  }

  let reportedUser: { display_name: string | null; username: string | null; account_status: string } | null = null;
  if (report.reported_user_id) {
    const { data } = await supabase
      .from('profiles')
      .select('display_name, username, account_status')
      .eq('id', report.reported_user_id)
      .maybeSingle();
    reportedUser = data;
  }

  return { report, contentPreview, contentType, contentId, reportedUser };
}

export async function fetchModerationItemContext(item: {
  content_type: string;
  content_id: string | null;
}) {
  if (!item.content_id) return { preview: null, contentType: null as ContentType | null };

  const type = item.content_type;
  if (type === 'discussion') {
    const { data } = await supabase
      .from('academic_discussions')
      .select('title')
      .eq('id', item.content_id)
      .maybeSingle();
    return { preview: data?.title ?? null, contentType: null };
  }
  if (type === 'media') {
    const { data } = await supabase
      .from('media_assets')
      .select('original_filename, mime_type, moderation_status')
      .eq('id', item.content_id)
      .maybeSingle();
    const label = [data?.moderation_status, data?.original_filename ?? data?.mime_type].filter(Boolean).join(' · ');
    return { preview: label || 'Quarantined upload', contentType: null };
  }

  const tableMap = {
    post: 'posts',
    comment: 'post_comments',
    message: 'messages',
    profile: 'profiles',
  } as const;
  if (!(type in tableMap)) return { preview: null, contentType: null };
  const table = tableMap[type as keyof typeof tableMap];

  const col = type === 'profile' ? 'display_name' : 'content';
  const { data } = await supabase.from(table).select(col).eq('id', item.content_id).maybeSingle();
  return {
    preview: (data as Record<string, string> | null)?.[col] ?? null,
    contentType: type === 'profile' ? null : (type as ContentType),
  };
}
