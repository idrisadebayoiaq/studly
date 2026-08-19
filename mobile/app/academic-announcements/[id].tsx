import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import {
  fetchAcademicAnnouncement,
  getAcademicAttachmentUrl,
  type AcademicAnnouncementAttachment,
} from '@/services/academic-announcements';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

export default function AcademicAnnouncementDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, fontSize: fs } = useTheme();
  const announcement = useQuery({
    queryKey: ['academic-announcement', id],
    queryFn: () => fetchAcademicAnnouncement(id!),
    enabled: Boolean(id),
  });

  const openAttachment = async (attachment: AcademicAnnouncementAttachment) => {
    try {
      await Linking.openURL(await getAcademicAttachmentUrl(attachment));
    } catch (error) {
      Alert.alert(
        'Could not open attachment',
        error instanceof Error ? error.message : 'Try again.'
      );
    }
  };

  if (announcement.isLoading) return <LoadingScreen />;
  if (!announcement.data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>This announcement is unavailable or expired.</Text>
      </View>
    );
  }

  const item = announcement.data;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <View style={[styles.official, { backgroundColor: colors.surfaceSecondary }]}>
        <Ionicons name="shield-checkmark" size={24} color={colors.success} />
        <View style={styles.flex}>
          <Text style={{ color: colors.success, fontWeight: '900' }}>VERIFIED OFFICIAL</Text>
          <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>
            Published by authorized academic staff
          </Text>
        </View>
      </View>

      <Text style={[styles.title, { color: colors.text, fontSize: fs.xxl }]}>
        {item.title}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: fs.sm }}>
        {item.scope_type.replace('_', ' ')} · {new Date(item.published_at).toLocaleString()}
      </Text>

      <Card style={styles.card}>
        <Text style={{ color: colors.text, fontSize: fs.md, lineHeight: 25 }}>{item.body}</Text>
      </Card>

      {item.expires_at ? (
        <Text style={{ color: colors.textMuted, fontSize: fs.xs }}>
          Available until {new Date(item.expires_at).toLocaleString()}
        </Text>
      ) : null}

      {item.academic_announcement_attachments?.length ? (
        <Card style={styles.card}>
          <Text style={[styles.subtitle, { color: colors.text }]}>Attachments</Text>
          {item.academic_announcement_attachments.map((attachment) => (
            <Button
              key={attachment.id}
              title={attachment.media_assets?.original_filename ?? 'Open attachment'}
              variant="secondary"
              onPress={() => openAttachment(attachment)}
            />
          ))}
          <Text style={{ color: colors.textMuted, fontSize: fs.xs }}>
            Private links expire after 15 minutes.
          </Text>
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.lg },
  official: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  flex: { flex: 1 },
  title: { fontWeight: '900' },
  subtitle: { fontSize: FontSize.md, fontWeight: '800' },
  card: { gap: Spacing.md },
});
