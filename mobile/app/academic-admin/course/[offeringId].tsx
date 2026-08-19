import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  adminEnrollStudent,
  assignCourseStaff,
  createCourseMeeting,
  endCourseStaffAssignment,
  fetchActiveCourseJoinCodes,
  fetchCourseMaterials,
  fetchCourseMeetings,
  fetchCourseOffering,
  fetchCourseStaff,
  fetchPendingCourseEnrollments,
  publishCourseMaterial,
  reviewCourseEnrollment,
  revokeCourseJoinCode,
} from '@/services/course-platform';
import { fetchDirectoryProfiles, searchDirectoryProfiles } from '@/services/directory';
import { uploadMedia } from '@/services/storage';
import { withAppLockSuppressed } from '@/lib/app-lock-gate';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { FontSize, Radius, Spacing } from '@/constants/theme';

const STAFF_ROLES = ['lecturer', 'teaching_assistant', 'course_representative'] as const;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CourseOfferingManagementScreen() {
  const { offeringId } = useLocalSearchParams<{ offeringId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [staffRole, setStaffRole] = useState<(typeof STAFF_ROLES)[number]>('lecturer');
  const [materialTitle, setMaterialTitle] = useState('');
  const [day, setDay] = useState(1);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [room, setRoom] = useState('');
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  );
  const [working, setWorking] = useState(false);

  const offering = useQuery({
    queryKey: ['course-offering', offeringId],
    queryFn: () => fetchCourseOffering(offeringId!),
    enabled: Boolean(offeringId),
  });
  const pending = useQuery({
    queryKey: ['pending-course-enrollments', offeringId],
    queryFn: () => fetchPendingCourseEnrollments(offeringId!),
    enabled: Boolean(offeringId),
  });
  const profiles = useQuery({
    queryKey: ['course-enrollment-profiles', pending.data?.map((item) => item.user_id)],
    queryFn: () => fetchDirectoryProfiles((pending.data ?? []).map((item) => item.user_id)),
    enabled: Boolean(pending.data?.length),
  });
  const searchResults = useQuery({
    queryKey: ['course-staff-search', search],
    queryFn: () => searchDirectoryProfiles(search, user?.id),
    enabled: search.trim().length >= 2,
  });
  const materials = useQuery({
    queryKey: ['course-materials', offeringId],
    queryFn: () => fetchCourseMaterials(offeringId!),
    enabled: Boolean(offeringId),
  });
  const meetings = useQuery({
    queryKey: ['course-meetings', offeringId],
    queryFn: () => fetchCourseMeetings(offeringId!),
    enabled: Boolean(offeringId),
  });
  const staff = useQuery({
    queryKey: ['course-staff', offeringId],
    queryFn: () => fetchCourseStaff(offeringId!),
    enabled: Boolean(offeringId),
  });
  const joinCodes = useQuery({
    queryKey: ['course-join-codes', offeringId],
    queryFn: () => fetchActiveCourseJoinCodes(offeringId!),
    enabled: Boolean(offeringId),
  });
  const profileById = useMemo(
    () => new Map((profiles.data ?? []).map((profile) => [profile.id, profile])),
    [profiles.data]
  );

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['pending-course-enrollments', offeringId] }),
      queryClient.invalidateQueries({ queryKey: ['course-materials', offeringId] }),
      queryClient.invalidateQueries({ queryKey: ['course-meetings', offeringId] }),
      queryClient.invalidateQueries({ queryKey: ['course-staff', offeringId] }),
      queryClient.invalidateQueries({ queryKey: ['course-join-codes', offeringId] }),
    ]);
  };

  const review = async (id: string, decision: 'enrolled' | 'rejected') => {
    try {
      await reviewCourseEnrollment(id, decision);
      await refresh();
    } catch (error) {
      Alert.alert('Review failed', error instanceof Error ? error.message : 'Try again.');
    }
  };

  const assign = async () => {
    if (!selectedUserId) {
      Alert.alert('Select a user', 'Search and select a verified institution member.');
      return;
    }
    setWorking(true);
    try {
      await assignCourseStaff({
        offeringId: offeringId!,
        userId: selectedUserId,
        role: staffRole,
      });
      setSearch('');
      setSelectedUserId(null);
      await refresh();
      Alert.alert('Assigned', 'The course role is active.');
    } catch (error) {
      Alert.alert('Could not assign role', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setWorking(false);
    }
  };

  const forceEnroll = async () => {
    if (!selectedUserId) {
      Alert.alert('Select a student', 'Search and select a verified student first.');
      return;
    }
    setWorking(true);
    try {
      await adminEnrollStudent(offeringId!, selectedUserId);
      setSearch('');
      setSelectedUserId(null);
      await refresh();
      Alert.alert('Student enrolled', 'The student now has enrolled access.');
    } catch (error) {
      Alert.alert('Could not enroll', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setWorking(false);
    }
  };

  const uploadMaterial = async () => {
    if (!user || !offering.data || !materialTitle.trim()) {
      Alert.alert('Title required', 'Enter a material title first.');
      return;
    }
    await withAppLockSuppressed(async () => {
      const picked = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        type: ['application/pdf', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      });
      if (picked.canceled || !picked.assets[0]) return;
      const file = picked.assets[0];
      setWorking(true);
      try {
        const asset = await uploadMedia({
          uri: file.uri,
          userId: user.id,
          purpose: 'document',
          mediaType: 'document',
          mimeType: file.mimeType ?? 'application/octet-stream',
          fileName: file.name,
          fileSize: file.size,
        });
        await publishCourseMaterial({
          institutionId: offering.data.institution_id,
          offeringId: offeringId!,
          mediaAssetId: asset.id,
          title: materialTitle,
          materialType: 'document',
          userId: user.id,
        });
        setMaterialTitle('');
        await refresh();
      } catch (error) {
        Alert.alert('Upload failed', error instanceof Error ? error.message : 'Try again.');
      } finally {
        setWorking(false);
      }
    });
  };

  const addMeeting = async () => {
    if (!user || !offering.data) return;
    setWorking(true);
    try {
      await createCourseMeeting({
        institutionId: offering.data.institution_id,
        offeringId: offeringId!,
        dayOfWeek: day,
        startTime,
        endTime,
        timezone,
        room,
        userId: user.id,
      });
      await refresh();
      Alert.alert('Meeting added', 'Enrolled students can now see this schedule.');
    } catch (error) {
      Alert.alert('Could not add meeting', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>
        {offering.data?.academic_courses.code ?? 'Course'} management
      </Text>
      <Text style={{ color: colors.textSecondary }}>
        {offering.data?.academic_courses.title}
      </Text>

      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Enrollment requests</Text>
        {(pending.data ?? []).map((enrollment) => {
          const profile = profileById.get(enrollment.user_id);
          return (
            <View key={enrollment.id} style={styles.row}>
              <View style={styles.flex}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>
                  {profile?.display_name ?? profile?.username ?? 'Verified student'}
                </Text>
                <Text style={{ color: colors.textMuted }}>
                  Requested {new Date(enrollment.requested_at).toLocaleDateString()}
                </Text>
              </View>
              <Button title="Approve" onPress={() => review(enrollment.id, 'enrolled')} style={styles.small} />
              <Button title="Reject" variant="secondary" onPress={() => review(enrollment.id, 'rejected')} style={styles.small} />
            </View>
          );
        })}
        {!pending.data?.length ? (
          <Text style={{ color: colors.textMuted }}>No pending requests.</Text>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Assign course team</Text>
        <Input label="Search verified member" value={search} onChangeText={setSearch} />
        <View style={styles.chips}>
          {(searchResults.data ?? []).map((profile) => (
            <Choice
              key={profile.id}
              label={profile.display_name ?? profile.username ?? 'User'}
              selected={selectedUserId === profile.id}
              onPress={() => setSelectedUserId(profile.id)}
              colors={colors}
            />
          ))}
        </View>
        <View style={styles.chips}>
          {STAFF_ROLES.map((role) => (
            <Choice
              key={role}
              label={role.replace('_', ' ')}
              selected={staffRole === role}
              onPress={() => setStaffRole(role)}
              colors={colors}
            />
          ))}
        </View>
        <Button title="Assign role" onPress={assign} loading={working} />
        <Button title="Admin enroll selected student" variant="secondary" onPress={forceEnroll} loading={working} />
        {(staff.data ?? []).map((member) => (
          <View key={member.id} style={styles.row}>
            <Text style={{ color: colors.text, flex: 1, textTransform: 'capitalize' }}>
              {member.staff_role.replace('_', ' ')}
            </Text>
            <Button
              title="End"
              variant="secondary"
              style={styles.small}
              onPress={async () => {
                try {
                  await endCourseStaffAssignment(member.id);
                  await refresh();
                } catch (error) {
                  Alert.alert(
                    'Could not end assignment',
                    error instanceof Error ? error.message : 'Try again.'
                  );
                }
              }}
            />
          </View>
        ))}
      </Card>

      {offering.data?.join_policy === 'code' ? (
        <Card style={styles.card}>
          <Text style={[styles.subtitle, { color: colors.text }]}>Active join codes</Text>
          {(joinCodes.data ?? []).map((code) => (
            <View key={code.id} style={styles.row}>
              <View style={styles.flex}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>
                  Ends with {code.code_hint}
                </Text>
                <Text style={{ color: colors.textMuted }}>
                  Uses {code.use_count}
                  {code.max_uses != null ? ` / ${code.max_uses}` : ''} · expires{' '}
                  {new Date(code.expires_at).toLocaleDateString()}
                </Text>
              </View>
              <Button
                title="Revoke"
                variant="secondary"
                style={styles.small}
                onPress={async () => {
                  try {
                    await revokeCourseJoinCode(code.id);
                    await refresh();
                  } catch (error) {
                    Alert.alert(
                      'Could not revoke code',
                      error instanceof Error ? error.message : 'Try again.'
                    );
                  }
                }}
              />
            </View>
          ))}
          {!joinCodes.data?.length ? (
            <Text style={{ color: colors.textMuted }}>
              No active codes. Issue one from the offerings list.
            </Text>
          ) : null}
        </Card>
      ) : null}

      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Publish material</Text>
        <Input label="Material title" value={materialTitle} onChangeText={setMaterialTitle} />
        <Button title="Choose document and publish" onPress={uploadMaterial} loading={working} />
        {(materials.data ?? []).map((material) => (
          <Text key={material.id} style={{ color: colors.text }}>
            • {material.title}
          </Text>
        ))}
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Course schedule</Text>
        <Button
          title="Publish verified official announcement"
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/academic-announcements/create',
              params: {
                institutionId: offering.data!.institution_id,
                scopeType: 'course',
                scopeId: offeringId!,
              },
            })
          }
        />
        <View style={styles.chips}>
          {DAYS.map((label, index) => (
            <Choice
              key={label}
              label={label}
              selected={day === index}
              onPress={() => setDay(index)}
              colors={colors}
            />
          ))}
        </View>
        <View style={styles.times}>
          <Input label="Starts" value={startTime} onChangeText={setStartTime} placeholder="09:00" />
          <Input label="Ends" value={endTime} onChangeText={setEndTime} placeholder="10:00" />
        </View>
        <Input label="Timezone" value={timezone} onChangeText={setTimezone} />
        <Input label="Room (optional)" value={room} onChangeText={setRoom} />
        <Button title="Add meeting" onPress={addMeeting} loading={working} />
        {(meetings.data ?? []).map((meeting) => (
          <View key={meeting.id} style={styles.row}>
            <Text style={{ color: colors.text, flex: 1 }}>
              • {DAYS[meeting.day_of_week]} {meeting.start_time.slice(0, 5)}–
              {meeting.end_time.slice(0, 5)} {meeting.room ?? ''}
            </Text>
            <Button
              title="Change"
              variant="secondary"
              style={styles.small}
              onPress={() =>
                router.push({
                  pathname: '/academic-announcements/schedule-change',
                  params: { meetingId: meeting.id },
                })
              }
            />
          </View>
        ))}
      </Card>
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
      <Text style={{ color: selected ? colors.white : colors.text, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  subtitle: { fontSize: FontSize.md, fontWeight: '800' },
  card: { gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  small: { minHeight: 38, paddingHorizontal: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  choice: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  times: { gap: Spacing.sm },
});
