import { useMemo, useState } from 'react';
import { ScrollView, Share, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import {
  createFinanceShareLink,
  fetchMyFinanceReports,
} from '@/services/finance';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';

type ShareLinkResult = {
  share_link_id?: string;
  token?: string;
  expires_at?: string;
  link?: { id: string; expires_at: string };
};

function defaultExpiryIso() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  return date.toISOString();
}

export default function FinanceShareScreen() {
  const { reportId } = useLocalSearchParams<{ reportId?: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const message = useActionMessage();
  const queryClient = useQueryClient();
  const [label, setLabel] = useState('');
  const [expiresAt, setExpiresAt] = useState(defaultExpiryIso);
  const [creating, setCreating] = useState(false);
  const [createdToken, setCreatedToken] = useState<string | null>(null);

  const reports = useQuery({
    queryKey: ['finance-reports', user?.id],
    queryFn: () => fetchMyFinanceReports(user!.id),
    enabled: Boolean(user),
  });

  const report = useMemo(
    () => reports.data?.find((item) => item.id === reportId) ?? null,
    [reportId, reports.data]
  );

  if (reports.isLoading) return <LoadingScreen />;

  const expiryValid = !Number.isNaN(Date.parse(expiresAt)) && new Date(expiresAt) > new Date();

  const createLink = async () => {
    if (!reportId || !expiryValid) return;
    setCreating(true);
    try {
      const result = (await createFinanceShareLink(
        reportId,
        label.trim() || null,
        expiresAt
      )) as ShareLinkResult;
      const token = result.token ?? null;
      setCreatedToken(token);
      await queryClient.invalidateQueries({ queryKey: ['finance-share-links'] });
      message.success('Share link created', 'Copy the token now — it is only shown once.');
    } catch (error) {
      message.error('Could not create share link', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setCreating(false);
    }
  };

  const shareToken = async () => {
    if (!createdToken) return;
    try {
      await Share.share({ message: createdToken });
    } catch {
      message.error('Could not open share sheet');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>Share finance report</Text>
      {!report ? (
        <Card>
          <Text style={{ color: colors.error }}>Select a report from the reports screen first.</Text>
        </Card>
      ) : (
        <>
          <Card style={styles.reportCard}>
            <Text style={{ color: colors.textSecondary }}>Report</Text>
            <Text style={[styles.reportTitle, { color: colors.text }]}>{report.title}</Text>
            <Text style={{ color: colors.textMuted, fontSize: FontSize.sm }}>
              Snapshot from {new Date(report.snapshot.generated_at).toLocaleString()}
            </Text>
          </Card>

          <Input
            label="Link label"
            value={label}
            onChangeText={setLabel}
            placeholder="Optional label for recipients"
          />
          <Input
            label="Expires at (ISO)"
            value={expiresAt}
            onChangeText={setExpiresAt}
            placeholder={defaultExpiryIso()}
            hint="Use an ISO timestamp in the future."
            error={!expiryValid ? 'Expiry must be a valid future date.' : undefined}
          />
          <Button
            title="Create share link"
            onPress={createLink}
            loading={creating}
            disabled={!expiryValid}
          />

          {createdToken ? (
            <Card style={styles.tokenCard}>
              <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>One-time access token</Text>
              <Text selectable style={[styles.token, { color: colors.text }]}>
                {createdToken}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: FontSize.sm }}>
                This token is shown once. Share it securely with the intended recipient.
              </Text>
              <Button title="Share token" variant="secondary" onPress={shareToken} />
            </Card>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  reportCard: { gap: Spacing.xs },
  reportTitle: { fontSize: FontSize.lg, fontWeight: '800' },
  tokenCard: { gap: Spacing.sm },
  token: { fontFamily: 'SpaceMono', fontSize: FontSize.sm },
});
