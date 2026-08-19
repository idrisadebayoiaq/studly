import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchMyAppeals, submitAppeal } from '@/services/announcements';
import { fetchProfile } from '@/services/profiles';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FontSize, Spacing } from '@/constants/theme';

export default function AppealScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [reason, setReason] = useState('');

  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: () => fetchProfile(user!.id),
    enabled: !!user,
  });

  const { data: appeals = [], refetch } = useQuery({
    queryKey: ['my-appeals', user?.id],
    queryFn: () => fetchMyAppeals(user!.id),
    enabled: !!user,
  });

  const pending = appeals.find((a) => a.status === 'pending');

  const mutation = useMutation({
    mutationFn: () => submitAppeal(user!.id, reason),
    onSuccess: () => {
      Alert.alert('Submitted', 'Your appeal has been sent to the admin team.');
      setReason('');
      refetch();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const canAppeal = profile?.account_status === 'suspended' || profile?.account_status === 'restricted';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.section}>
          <Text style={[styles.title, { color: colors.text }]}>Account appeal</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>
            If your account was suspended or restricted, explain why it should be restored. An admin will review your
            appeal.
          </Text>
          {profile?.ban_reason ? (
            <Text style={[styles.ban, { color: colors.error }]}>Reason: {profile.ban_reason}</Text>
          ) : null}
        </Card>

        {pending ? (
          <Card>
            <Text style={[styles.body, { color: colors.textSecondary }]}>
              You have a pending appeal submitted {new Date(pending.created_at).toLocaleString()}. Please wait for review.
            </Text>
          </Card>
        ) : canAppeal ? (
          <Card style={styles.section}>
            <Input
              label="Why should your account be restored?"
              value={reason}
              onChangeText={setReason}
              placeholder="Explain your situation…"
              multiline
              style={{ minHeight: 120, textAlignVertical: 'top' }}
            />
            <Button
              title="Submit appeal"
              onPress={() => {
                if (!reason.trim()) {
                  Alert.alert('Required', 'Please explain your appeal.');
                  return;
                }
                mutation.mutate();
              }}
              loading={mutation.isPending}
            />
          </Card>
        ) : (
          <Card>
            <Text style={[styles.body, { color: colors.textSecondary }]}>Your account is active — no appeal needed.</Text>
          </Card>
        )}

        {appeals.length > 0 ? (
          <>
            <Text style={[styles.label, { color: colors.textMuted }]}>Past appeals</Text>
            {appeals.map((a) => (
              <Card key={a.id}>
                <Text style={[styles.status, { color: colors.text }]}>{a.status}</Text>
                <Text style={[styles.body, { color: colors.textSecondary }]}>{a.reason}</Text>
              </Card>
            ))}
          </>
        ) : null}

        <Button title="Back" variant="secondary" onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  section: { gap: Spacing.sm },
  title: { fontSize: FontSize.lg, fontWeight: '800' },
  body: { fontSize: FontSize.sm, lineHeight: 22 },
  ban: { fontSize: FontSize.sm, marginTop: Spacing.sm },
  label: { fontSize: FontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  status: { fontSize: FontSize.sm, fontWeight: '700', textTransform: 'capitalize', marginBottom: 4 },
});
