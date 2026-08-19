import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import {
  isPrivateNotificationPayload,
  sanitizePrivateNotification,
} from '@/lib/vault-crypto';
import type { Json } from '@/types/database';

export { isPrivateNotificationPayload } from '@/lib/vault-crypto';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const data = (notification.request.content.data ?? {}) as Record<string, unknown>;
      const type = String(data.type ?? '');
      const sensitive = isPrivateNotificationPayload(data, type);
      return {
        shouldShowAlert: true,
        shouldPlaySound: !sensitive,
        shouldSetBadge: true,
        shouldShowBanner: !sensitive,
        shouldShowList: !sensitive,
      };
    },
  });
}

export async function registerForPushNotifications(userId: string) {
  if (Platform.OS === 'web' || !Device.isDevice) return null;

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
    await Notifications.setNotificationChannelAsync('tasks', {
      name: 'Tasks & Assignments',
      importance: Notifications.AndroidImportance.HIGH,
    });
    await Notifications.setNotificationChannelAsync('exams', {
      name: 'Exams',
      importance: Notifications.AndroidImportance.HIGH,
    });
    await Notifications.setNotificationChannelAsync('social', {
      name: 'Social',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await Notifications.setNotificationChannelAsync('private', {
      name: 'Private area',
      importance: Notifications.AndroidImportance.LOW,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.SECRET,
    });
  }

  const tokens: { token: string; token_type: 'expo' | 'fcm'; platform: string }[] = [];

  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    if (projectId) {
      const expoToken = await Notifications.getExpoPushTokenAsync({ projectId });
      tokens.push({
        token: expoToken.data,
        token_type: 'expo',
        platform: Platform.OS,
      });
    }
  } catch {
    // Expo push token requires EAS project — FCM fallback below
  }

  try {
    const deviceToken = await Notifications.getDevicePushTokenAsync();
    if (deviceToken.data) {
      tokens.push({
        token: deviceToken.data as string,
        token_type: 'fcm',
        platform: Platform.OS,
      });
    }
  } catch {
    // Native FCM token available in dev/production builds with google-services.json
  }

  for (const t of tokens) {
    await supabase.from('push_tokens').upsert(
      {
        user_id: userId,
        token: t.token,
        platform: t.platform,
        token_type: t.token_type,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,token' }
    );
  }

  return tokens[0]?.token ?? null;
}

export async function unregisterCurrentPushTokens(userId: string) {
  if (Platform.OS === 'web' || !Device.isDevice) return;

  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return;

  const tokens: string[] = [];
  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;
    if (projectId) {
      const expoToken = await Notifications.getExpoPushTokenAsync({ projectId });
      if (expoToken.data) tokens.push(expoToken.data);
    }
  } catch {
    // Token may be unavailable in Expo Go or after credentials rotate.
  }

  try {
    const deviceToken = await Notifications.getDevicePushTokenAsync();
    if (deviceToken.data) tokens.push(String(deviceToken.data));
  } catch {
    // Native token may be unavailable on this build.
  }

  if (!tokens.length) return;
  await supabase
    .from('push_tokens')
    .delete()
    .eq('user_id', userId)
    .in('token', [...new Set(tokens)]);
}

export async function scheduleLocalReminder(
  id: string,
  title: string,
  body: string,
  fireAt: Date,
  channelId: 'default' | 'tasks' | 'exams' = 'default',
  notifType?: 'task' | 'exam' | 'offline' | 'lecture'
) {
  if (fireAt.getTime() <= Date.now()) return null;

  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      data: {
        id,
        type:
          notifType ??
          (channelId === 'tasks' ? 'task' : channelId === 'exams' ? 'exam' : 'general'),
      },
      ...(Platform.OS === 'android' ? { channelId } : {}),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: fireAt,
    },
  });
}

export async function cancelLocalReminder(notificationId: string) {
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // ignore
  }
}

export async function scheduleTaskReminder(
  taskId: string,
  userId: string,
  title: string,
  reminderAt: string
) {
  const fireAt = new Date(reminderAt);
  const notifTitle = 'Task reminder';
  const body = title;

  await scheduleLocalReminder(taskId, notifTitle, body, fireAt, 'tasks');

  await supabase.from('scheduled_pushes').upsert(
    {
      user_id: userId,
      reference_type: 'task',
      reference_id: taskId,
      fire_at: reminderAt,
      title: notifTitle,
      body,
      sent_at: null,
    },
    { onConflict: 'reference_type,reference_id' }
  );
}

export async function scheduleExamReminder(
  examId: string,
  userId: string,
  title: string,
  reminderAt: string
) {
  const fireAt = new Date(reminderAt);
  const notifTitle = 'Exam reminder';
  const body = title;

  await scheduleLocalReminder(examId, notifTitle, body, fireAt, 'exams');

  await supabase.from('scheduled_pushes').upsert(
    {
      user_id: userId,
      reference_type: 'exam',
      reference_id: examId,
      fire_at: reminderAt,
      title: notifTitle,
      body,
      sent_at: null,
    },
    { onConflict: 'reference_type,reference_id' }
  );
}

export async function clearScheduledPush(referenceType: string, referenceId: string) {
  await supabase
    .from('scheduled_pushes')
    .delete()
    .eq('reference_type', referenceType)
    .eq('reference_id', referenceId);
}

/** Schedule local lecture reminders for the next ~4 weeks based on day_of_week + start_time. */
export async function scheduleLectureRemindersForEntries(
  userId: string,
  entries: { day_of_week: number; start_time: string; subject: string; reminder_minutes?: number }[],
  semesterEnd: string
) {
  const prefs = await supabase
    .from('notification_preferences')
    .select('lecture_reminders, push_enabled')
    .eq('user_id', userId)
    .maybeSingle();

  if (prefs.data && (prefs.data.lecture_reminders === false || prefs.data.push_enabled === false)) {
    return;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('lectures', {
      name: 'Lectures',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  const end = new Date(semesterEnd);
  end.setHours(23, 59, 59, 999);
  const horizon = new Date(Date.now() + 28 * 86400000);
  const until = end < horizon ? end : horizon;

  for (const entry of entries) {
    const reminderMins = entry.reminder_minutes ?? 10;
    for (let i = 0; i < 28; i++) {
      const day = new Date();
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() + i);
      if (day.getDay() !== entry.day_of_week) continue;
      if (day > until) break;

      const [hh, mm] = entry.start_time.slice(0, 5).split(':').map(Number);
      const fireAt = new Date(day);
      fireAt.setHours(hh, mm, 0, 0);
      fireAt.setMinutes(fireAt.getMinutes() - reminderMins);
      if (fireAt.getTime() <= Date.now()) continue;

      const id = `lecture-${entry.day_of_week}-${entry.start_time}-${ymd(day)}`;
      await scheduleLocalReminder(
        id,
        'Lecture soon',
        `${entry.subject} starts in ${reminderMins} minutes`,
        fireAt,
        'default',
        'lecture'
      );
    }
  }
}

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

export async function sendPushViaServer(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, unknown>
) {
  const { data: result, error } = await supabase.functions.invoke('send-push', {
    body: { user_id: userId, title, body, data },
  });
  if (error) throw error;
  return result;
}

export async function createInAppNotification(
  userId: string,
  type: string,
  title: string,
  body: string,
  data?: Record<string, unknown>
) {
  const safe = sanitizePrivateNotification({ type, title, body, data });
  const { error } = await supabase.from('notifications').insert({
    user_id: userId,
    type: safe.type,
    title: safe.title,
    body: safe.body,
    data: safe.data as Json,
  });
  if (error) throw error;
}
