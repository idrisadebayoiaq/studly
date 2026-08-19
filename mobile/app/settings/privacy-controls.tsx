import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spacing } from '@/constants/theme';

type PrivacySettings = {
  user_id: string;
  profile_visibility: string;
  posts_visibility: string;
  show_bio: boolean;
  show_school: boolean;
  show_followers: boolean;
};

const OPTIONS = ['public', 'private'] as const;

async function fetchPrivacy(userId: string) {
  const { data, error } = await supabase
    .from('privacy_settings')
    .select('user_id, profile_visibility, posts_visibility, show_bio, show_school, show_followers, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (data) return data as PrivacySettings;
  const { data: created, error: insertError } = await supabase
    .from('privacy_settings')
    .insert({
      user_id: userId,
      profile_visibility: 'public',
      posts_visibility: 'public',
      show_bio: true,
      show_school: true,
      show_followers: true,
    })
    .select()
    .single();
  if (insertError) throw insertError;
  return created as PrivacySettings;
}

async function savePrivacy(userId: string, updates: Partial<PrivacySettings>) {
  const { error } = await supabase
    .from('privacy_settings')
    .upsert({ user_id: userId, ...updates, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export default function PrivacyControlsScreen() {
  const { user } = useAuth();
  const { colors, fontSize: fs } = useTheme();
  const queryClient = useQueryClient();

  const { data: prefs } = useQuery({
    queryKey: ['privacy-settings', user?.id],
    queryFn: () => fetchPrivacy(user!.id),
    enabled: !!user,
  });

  const mutation = useMutation({
    mutationFn: (updates: Partial<PrivacySettings>) => savePrivacy(user!.id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['privacy-settings'] });
      Alert.alert('Saved', 'Privacy settings updated.');
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const Field = ({
    label,
    value,
    field,
  }: {
    label: string;
    value?: string;
    field: 'profile_visibility';
  }) => (
    <Card style={styles.section}>
      <Text style={[styles.label, { color: colors.text, fontSize: fs.md }]}>{label}</Text>
      <View style={styles.options}>
        {OPTIONS.map((opt) => (
          <Button
            key={opt}
            title={opt}
            variant={value === opt ? 'primary' : 'secondary'}
            onPress={() => mutation.mutate({ [field]: opt })}
            style={styles.opt}
          />
        ))}
      </View>
    </Card>
  );

  const Toggle = ({
    label,
    value,
    field,
  }: {
    label: string;
    value?: boolean;
    field: 'show_bio' | 'show_school';
  }) => (
    <Card style={styles.section}>
      <Text style={[styles.label, { color: colors.text, fontSize: fs.md }]}>{label}</Text>
      <View style={styles.options}>
        <Button
          title="Visible"
          variant={value ? 'primary' : 'secondary'}
          onPress={() => mutation.mutate({ [field]: true })}
          style={styles.opt}
        />
        <Button
          title="Hidden"
          variant={!value ? 'primary' : 'secondary'}
          onPress={() => mutation.mutate({ [field]: false })}
          style={styles.opt}
        />
      </View>
    </Card>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.intro, { color: colors.textSecondary, fontSize: fs.sm }]}>
        Control who can see your profile, and hide individual fields.
      </Text>
      <Field label="Profile visibility" value={prefs?.profile_visibility} field="profile_visibility" />
      <Toggle label="Show bio" value={prefs?.show_bio} field="show_bio" />
      <Toggle label="Show school" value={prefs?.show_school} field="show_school" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  intro: { lineHeight: 22 },
  section: { gap: Spacing.sm },
  label: { fontWeight: '700' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  opt: { minWidth: 90 },
});
