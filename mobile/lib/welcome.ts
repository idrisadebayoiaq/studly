import { supabase } from '@/lib/supabase';

/**
 * Sends welcome push/in-app notification once per user (server-enforced via profiles.welcome_sent_at).
 */
export async function sendWelcomePush(userId: string, displayName?: string) {
  const name = displayName?.split(' ')[0] ?? 'Student';
  const { error } = await supabase.functions.invoke('send-push', {
    body: {
      user_id: userId,
      title: 'Welcome to Studly! 🎓',
      body: `Hi ${name}! Your student ecosystem is ready. Set up your timetable and start organizing your school life.`,
      data: { type: 'welcome' },
    },
  });
  if (error) console.warn('Welcome push failed:', error.message);
}
