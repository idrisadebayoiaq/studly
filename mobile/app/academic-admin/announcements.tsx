import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchAcademicAnnouncements } from '@/services/academic-announcements';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

export default function AcademicAdminAnnouncementsScreen() {
  const { institutionId } = useLocalSearchParams<{ institutionId: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const announcements = useQuery({
    queryKey: ['academic-announcements'],
    queryFn: fetchAcademicAnnouncements,
  });
  const institutionAnnouncements = (announcements.data ?? []).filter(
    (item) => item.institution_id === institutionId
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text }]}>Official announcements</Text>
      <Text style={{ color: colors.textSecondary }}>
        Publish to institution, faculty, department, programme, or course scopes. Recipient
        resolution and notification fan-out are server-authoritative.
      </Text>
      <Button
        title="Publish official announcement"
        onPress={() =>
          router.push({
            pathname: '/academic-announcements/create',
            params: { institutionId },
          })
        }
      />
      <Button
        title="Open official feed"
        variant="secondary"
        onPress={() => router.push('/academic-announcements')}
      />

      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Active in this institution</Text>
        {institutionAnnouncements.map((item) => (
          <Pressable
            key={item.id}
            style={[styles.row, { borderBottomColor: colors.border }]}
            onPress={() =>
              router.push({
                pathname: '/academic-announcements/[id]',
                params: { id: item.id },
              })
            }>
            <View style={styles.flex}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>{item.title}</Text>
              <Text style={{ color: colors.textMuted, textTransform: 'capitalize' }}>
                {item.scope_type.replace('_', ' ')} · {item.category.replace('_', ' ')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ))}
        {!institutionAnnouncements.length ? (
          <Text style={{ color: colors.textMuted }}>No active announcements.</Text>
        ) : null}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  subtitle: { fontSize: FontSize.md, fontWeight: '800' },
  card: { gap: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1 },
});
