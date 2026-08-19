import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  publishAcademicAnnouncement,
  type AcademicAnnouncementCategory,
  type AcademicAnnouncementScope,
} from '@/services/academic-announcements';
import { fetchInstitutionHierarchy } from '@/services/hierarchy';
import { fetchInstitutionCourseAdminData } from '@/services/course-platform';
import { uploadMedia } from '@/services/storage';
import { withAppLockSuppressed } from '@/lib/app-lock-gate';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { FontSize, Radius, Spacing } from '@/constants/theme';

const SCOPES: AcademicAnnouncementScope[] = [
  'institution',
  'faculty',
  'department',
  'programme',
  'course',
];
const CATEGORIES: AcademicAnnouncementCategory[] = [
  'general',
  'urgent',
  'deadline',
  'event',
];

export default function CreateAcademicAnnouncementScreen() {
  const params = useLocalSearchParams<{
    institutionId?: string;
    scopeType?: AcademicAnnouncementScope;
    scopeId?: string;
  }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const lockedScope = params.scopeType === 'course' && Boolean(params.scopeId);
  const [scopeType, setScopeType] = useState<AcademicAnnouncementScope>(
    params.scopeType ?? 'institution'
  );
  const [scopeId, setScopeId] = useState<string | null>(params.scopeId ?? null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<AcademicAnnouncementCategory>('general');
  const [expiresAt, setExpiresAt] = useState('');
  const [attachmentId, setAttachmentId] = useState<string | null>(null);
  const [attachmentName, setAttachmentName] = useState('');
  const [working, setWorking] = useState(false);

  const hierarchy = useQuery({
    queryKey: ['institution-hierarchy', params.institutionId],
    queryFn: () => fetchInstitutionHierarchy(params.institutionId!),
    enabled: Boolean(params.institutionId && !lockedScope),
  });
  const courses = useQuery({
    queryKey: ['institution-course-admin', params.institutionId],
    queryFn: () => fetchInstitutionCourseAdminData(params.institutionId!),
    enabled: Boolean(params.institutionId && !lockedScope),
  });

  const scopeOptions = useMemo(() => {
    if (scopeType === 'faculty') {
      return (hierarchy.data?.faculties ?? []).map((item) => ({ id: item.id, label: item.name }));
    }
    if (scopeType === 'department') {
      return (hierarchy.data?.departments ?? []).map((item) => ({ id: item.id, label: item.name }));
    }
    if (scopeType === 'programme') {
      return (hierarchy.data?.programmes ?? []).map((item) => ({ id: item.id, label: item.name }));
    }
    if (scopeType === 'course') {
      return (courses.data?.offerings ?? []).map((item) => ({
        id: item.id,
        label: `${item.academic_courses.code} · ${item.section}`,
      }));
    }
    return [];
  }, [courses.data?.offerings, hierarchy.data, scopeType]);

  const pickAttachment = async () => {
    if (!user) return;
    await withAppLockSuppressed(async () => {
      const picked = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        type: [
          'application/pdf',
          'text/plain',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'image/*',
        ],
      });
      if (picked.canceled || !picked.assets[0]) return;
      const file = picked.assets[0];
      setWorking(true);
      try {
        const asset = await uploadMedia({
          uri: file.uri,
          userId: user.id,
          purpose: 'document',
          mediaType: file.mimeType?.startsWith('image/') ? 'image' : 'document',
          mimeType: file.mimeType ?? 'application/octet-stream',
          fileName: file.name,
          fileSize: file.size,
        });
        setAttachmentId(asset.id);
        setAttachmentName(file.name);
      } catch (error) {
        Alert.alert('Upload failed', error instanceof Error ? error.message : 'Try again.');
      } finally {
        setWorking(false);
      }
    });
  };

  const publish = async () => {
    if (!params.institutionId) {
      Alert.alert('Institution required', 'Open this form from an academic workspace.');
      return;
    }
    if (!title.trim() || !body.trim()) {
      Alert.alert('Missing fields', 'Enter a title and message.');
      return;
    }
    if (scopeType !== 'institution' && !scopeId) {
      Alert.alert('Scope required', `Select a ${scopeType}.`);
      return;
    }
    let normalizedExpiry: string | undefined;
    if (expiresAt.trim()) {
      const parsed = new Date(expiresAt.trim());
      if (Number.isNaN(parsed.getTime())) {
        Alert.alert('Invalid expiry', 'Use an ISO date such as 2026-09-30T17:00:00Z.');
        return;
      }
      normalizedExpiry = parsed.toISOString();
    }
    setWorking(true);
    try {
      await publishAcademicAnnouncement({
        institutionId: params.institutionId,
        scopeType,
        scopeId: scopeId ?? undefined,
        title,
        body,
        category,
        expiresAt: normalizedExpiry,
        mediaAssetIds: attachmentId ? [attachmentId] : [],
      });
      Alert.alert('Official announcement published', 'Affected students were notified.');
      router.replace('/academic-announcements');
    } catch (error) {
      Alert.alert('Could not publish', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Audience scope</Text>
        {lockedScope ? (
          <Text style={{ color: colors.textSecondary }}>
            This announcement is restricted to enrolled students in this course offering.
          </Text>
        ) : (
          <>
            <View style={styles.chips}>
              {SCOPES.map((scope) => (
                <Choice
                  key={scope}
                  label={scope}
                  selected={scopeType === scope}
                  onPress={() => {
                    setScopeType(scope);
                    setScopeId(null);
                  }}
                  colors={colors}
                />
              ))}
            </View>
            {scopeType !== 'institution' ? (
              <View style={styles.options}>
                {scopeOptions.map((option) => (
                  <Choice
                    key={option.id}
                    label={option.label}
                    selected={scopeId === option.id}
                    onPress={() => setScopeId(option.id)}
                    colors={colors}
                  />
                ))}
              </View>
            ) : null}
          </>
        )}
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Official message</Text>
        <Input label="Title" value={title} onChangeText={setTitle} maxLength={180} />
        <Input
          label="Message"
          value={body}
          onChangeText={setBody}
          multiline
          maxLength={6000}
          style={{ minHeight: 130, textAlignVertical: 'top' }}
        />
        <Text style={{ color: colors.textMuted }}>Category</Text>
        <View style={styles.chips}>
          {CATEGORIES.map((item) => (
            <Choice
              key={item}
              label={item.replace('_', ' ')}
              selected={category === item}
              onPress={() => setCategory(item)}
              colors={colors}
            />
          ))}
        </View>
        <Input
          label="Expiry (optional)"
          value={expiresAt}
          onChangeText={setExpiresAt}
          placeholder="2026-09-30T17:00:00Z"
        />
        <Button
          title={attachmentName || 'Add private attachment'}
          variant="secondary"
          onPress={pickAttachment}
          loading={working}
        />
      </Card>

      <Button title="Publish and notify affected students" onPress={publish} loading={working} />
    </ScrollView>
  );
}

function Choice({
  label,
  selected,
  onPress,
  colors,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.choice,
        {
          backgroundColor: selected ? colors.primary : colors.surfaceSecondary,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}>
      <Text
        style={{
          color: selected ? colors.white : colors.text,
          fontWeight: '700',
          textTransform: 'capitalize',
        }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  card: { gap: Spacing.md },
  subtitle: { fontSize: FontSize.md, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  options: { gap: Spacing.sm },
  choice: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
});
