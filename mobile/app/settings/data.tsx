import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { deleteMyAccount, shareExportedData } from '@/services/account';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spacing } from '@/constants/theme';

export default function DataPrivacyScreen() {
  const { user } = useAuth();
  const { colors, fontSize: fs } = useTheme();
  const router = useRouter();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleExport = async () => {
    if (!user) return;
    setExporting(true);
    try {
      await shareExportedData(user.id);
    } catch (e) {
      Alert.alert('Export failed', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete account permanently?',
      'This removes your profile, academic data, and signs you out. This cannot be undone. Export your data first if you need a copy.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete forever',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Confirm deletion', 'Are you absolutely sure?', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Yes, delete',
                style: 'destructive',
                onPress: async () => {
                  if (!user) return;
                  setDeleting(true);
                  try {
                    await deleteMyAccount(user.id);
                    router.replace('/(auth)/login');
                  } catch (e) {
                    Alert.alert('Delete failed', e instanceof Error ? e.message : 'Contact support.');
                    setDeleting(false);
                  }
                },
              },
            ]);
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Card style={styles.section}>
        <Text style={[styles.title, { color: colors.text, fontSize: fs.lg }]}>Export your data</Text>
        <Text style={[styles.body, { color: colors.textSecondary, fontSize: fs.sm }]}>
          Download a JSON copy of your profile, courses, tasks, notes, exams, goals, and timetable.
        </Text>
        <Button title="Export my data" onPress={handleExport} loading={exporting} />
      </Card>

      <Card style={styles.section}>
        <Text style={[styles.title, { color: colors.error, fontSize: fs.lg }]}>Delete account</Text>
        <Text style={[styles.body, { color: colors.textSecondary, fontSize: fs.sm }]}>
          Permanently delete your Studly account and associated academic content. Private vault items will be removed.
          This action cannot be undone.
        </Text>
        <Button title="Delete my account" variant="danger" onPress={handleDelete} loading={deleting} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  section: { gap: Spacing.md },
  title: { fontWeight: '800' },
  body: { lineHeight: 22 },
});
