import type { Href } from 'expo-router';

export type NotificationPayload = {
  type?: string;
  id?: string;
  announcement_id?: string;
  conversation_id?: string;
  post_id?: string;
  user_id?: string;
  action?: string;
  reference_type?: string;
  reference_id?: string;
  appeal_id?: string;
  [key: string]: unknown;
};

type Navigator = {
  push: (href: Href | string) => void;
};

/** Navigate to the screen that matches a push/in-app notification payload. */
export function navigateFromNotification(router: Navigator, raw: NotificationPayload | undefined | null) {
  if (!raw) {
    router.push('/notifications');
    return;
  }

  const type = (raw.type ?? raw.reference_type ?? 'general') as string;
  const id = (raw.id ?? raw.reference_id) as string | undefined;
  const assignmentId = (raw.assignment_id as string | undefined) ?? id;
  const examId = (raw.exam_id as string | undefined) ?? id;

  switch (type) {
    case 'task':
      router.push(id ? `/tasks/${id}` : '/tasks');
      break;
    case 'exam':
      router.push(id ? `/exams/${id}` : '/exams');
      break;
    case 'course_assignment':
      router.push(assignmentId ? `/assignments/${assignmentId}` : '/assignments');
      break;
    case 'course_exam':
      router.push(examId ? `/exams/official/${examId}` : '/exams');
      break;
    case 'welcome':
    case 'offline':
      router.push('/(tabs)');
      break;
    case 'announcement':
      if (raw.announcement_id) router.push(`/announcements/${raw.announcement_id}`);
      else router.push('/announcements');
      break;
    case 'academic_announcement':
      if (raw.announcement_id) {
        router.push(`/academic-announcements/${raw.announcement_id}`);
      } else {
        router.push('/academic-announcements');
      }
      break;
    case 'appeal':
    case 'account':
      router.push('/settings/appeal');
      break;
    case 'chat':
    case 'message':
      if (raw.conversation_id) router.push(`/chat/${raw.conversation_id}`);
      else router.push('/(tabs)/chat');
      break;
    case 'social':
      if (raw.user_id) router.push(`/user/${raw.user_id}`);
      else router.push('/notifications');
      break;
    case 'comment':
    case 'like':
    case 'follow':
    case 'friend_request':
      router.push('/notifications');
      break;
    case 'lecture':
      router.push('/timetable');
      break;
    case 'private':
    case 'private_vault':
    case 'private_item':
    case 'private_collection':
    case 'private_reminder':
      router.push('/private/auth');
      break;
    default:
      if (id && type === 'task') router.push('/tasks');
      else router.push('/notifications');
  }
}
