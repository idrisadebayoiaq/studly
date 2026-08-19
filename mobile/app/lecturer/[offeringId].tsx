import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  archiveCourseNotice,
  createCourseMeeting,
  fetchCourseMaterials,
  fetchCourseMeetings,
  fetchCourseNotices,
  fetchCourseOffering,
  fetchEnrolledCourseStudents,
  fetchPendingCourseEnrollments,
  listMyManagedOfferings,
  publishCourseMaterial,
  publishCourseNotice,
  reviewCourseEnrollment,
} from '@/services/course-platform';
import { fetchDirectoryProfiles } from '@/services/directory';
import {
  archiveCourseAssignment,
  archiveCourseExam,
  fetchCourseAssignments,
  fetchCourseExams,
  publishCourseAssignment,
  publishCourseExam,
} from '@/services/course-work';
import { uploadMedia } from '@/services/storage';
import { withAppLockSuppressed } from '@/lib/app-lock-gate';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function LecturerOfferingScreen() {
  const { offeringId } = useLocalSearchParams<{ offeringId: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [materialTitle, setMaterialTitle] = useState('');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [assignmentTitle, setAssignmentTitle] = useState('');
  const [assignmentDescription, setAssignmentDescription] = useState('');
  const [assignmentDue, setAssignmentDue] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [examAt, setExamAt] = useState('');
  const [examLocation, setExamLocation] = useState('');
  const [day, setDay] = useState(1);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [room, setRoom] = useState('');
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  );
  const [working, setWorking] = useState(false);

  const managed = useQuery({
    queryKey: ['lecturer-managed-offerings'],
    queryFn: listMyManagedOfferings,
  });
  const canManage = Boolean(
    managed.data?.some((offering) => offering.id === offeringId)
  );

  const offering = useQuery({
    queryKey: ['course-offering', offeringId],
    queryFn: () => fetchCourseOffering(offeringId!),
    enabled: Boolean(offeringId && canManage),
  });
  const pending = useQuery({
    queryKey: ['pending-course-enrollments', offeringId],
    queryFn: () => fetchPendingCourseEnrollments(offeringId!),
    enabled: Boolean(offeringId && canManage),
  });
  const students = useQuery({
    queryKey: ['enrolled-course-students', offeringId],
    queryFn: () => fetchEnrolledCourseStudents(offeringId!),
    enabled: Boolean(offeringId && canManage),
  });
  const studentIds = useMemo(
    () => [
      ...(pending.data ?? []).map((item) => item.user_id),
      ...(students.data ?? []).map((item) => item.user_id),
    ],
    [pending.data, students.data]
  );
  const profiles = useQuery({
    queryKey: ['lecturer-course-profiles', studentIds],
    queryFn: () => fetchDirectoryProfiles(studentIds),
    enabled: studentIds.length > 0,
  });
  const materials = useQuery({
    queryKey: ['course-materials', offeringId],
    queryFn: () => fetchCourseMaterials(offeringId!),
    enabled: Boolean(offeringId && canManage),
  });
  const meetings = useQuery({
    queryKey: ['course-meetings', offeringId],
    queryFn: () => fetchCourseMeetings(offeringId!),
    enabled: Boolean(offeringId && canManage),
  });
  const notices = useQuery({
    queryKey: ['course-notices', offeringId],
    queryFn: () => fetchCourseNotices(offeringId!),
    enabled: Boolean(offeringId && canManage),
  });
  const assignments = useQuery({
    queryKey: ['course-assignments', offeringId],
    queryFn: () => fetchCourseAssignments(offeringId!),
    enabled: Boolean(offeringId && canManage),
  });
  const exams = useQuery({
    queryKey: ['course-exams', offeringId],
    queryFn: () => fetchCourseExams(offeringId!),
    enabled: Boolean(offeringId && canManage),
  });
  const profileById = useMemo(
    () => new Map((profiles.data ?? []).map((profile) => [profile.id, profile])),
    [profiles.data]
  );

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['pending-course-enrollments', offeringId] }),
      queryClient.invalidateQueries({ queryKey: ['enrolled-course-students', offeringId] }),
      queryClient.invalidateQueries({ queryKey: ['course-materials', offeringId] }),
      queryClient.invalidateQueries({ queryKey: ['course-meetings', offeringId] }),
      queryClient.invalidateQueries({ queryKey: ['course-notices', offeringId] }),
      queryClient.invalidateQueries({ queryKey: ['course-assignments', offeringId] }),
      queryClient.invalidateQueries({ queryKey: ['course-exams', offeringId] }),
    ]);
  };

  if (managed.isLoading) return <LoadingScreen />;

  if (!canManage) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text, textAlign: 'center' }}>
          You can only manage offerings you are assigned to teach.
        </Text>
        <Button title="Back to workspace" onPress={() => router.replace('/lecturer')} />
      </View>
    );
  }

  const review = async (id: string, decision: 'enrolled' | 'rejected') => {
    try {
      await reviewCourseEnrollment(id, decision);
      await refresh();
    } catch (error) {
      Alert.alert('Review failed', error instanceof Error ? error.message : 'Try again.');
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
        type: [
          'application/pdf',
          'text/plain',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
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

  const publishNotice = async () => {
    if (!noticeTitle.trim() || !noticeBody.trim()) {
      Alert.alert('Notice incomplete', 'Enter both a title and message.');
      return;
    }
    setWorking(true);
    try {
      await publishCourseNotice({
        offeringId: offeringId!,
        title: noticeTitle,
        body: noticeBody,
      });
      setNoticeTitle('');
      setNoticeBody('');
      await refresh();
      Alert.alert('Notice published', 'Enrolled students can read this course notice.');
    } catch (error) {
      Alert.alert('Could not publish', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setWorking(false);
    }
  };

  const publishAssignment = async () => {
    if (!assignmentTitle.trim()) return Alert.alert('Title required', 'Enter an assignment title.');
    setWorking(true);
    try {
      await publishCourseAssignment({ offeringId: offeringId!, title: assignmentTitle.trim(), description: assignmentDescription.trim() || null,
        dueAt: assignmentDue ? new Date(assignmentDue).toISOString() : null });
      setAssignmentTitle(''); setAssignmentDescription(''); setAssignmentDue(''); await refresh();
    } catch (error) { Alert.alert('Could not publish', error instanceof Error ? error.message : 'Try again.'); } finally { setWorking(false); }
  };

  const publishExam = async () => {
    if (!examTitle.trim() || !examAt) return Alert.alert('Exam incomplete', 'Enter a title and exam date.');
    setWorking(true);
    try {
      await publishCourseExam({ offeringId: offeringId!, title: examTitle.trim(), examAt: new Date(examAt).toISOString(), location: examLocation.trim() || null });
      setExamTitle(''); setExamAt(''); setExamLocation(''); await refresh();
    } catch (error) { Alert.alert('Could not publish', error instanceof Error ? error.message : 'Try again.'); } finally { setWorking(false); }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>
        {offering.data?.academic_courses.code ?? 'Course'}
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
              <Button
                title="Reject"
                variant="secondary"
                onPress={() => review(enrollment.id, 'rejected')}
                style={styles.small}
              />
            </View>
          );
        })}
        {!pending.data?.length ? (
          <Text style={{ color: colors.textMuted }}>No pending requests.</Text>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Enrolled students</Text>
        {(students.data ?? []).map((enrollment) => {
          const profile = profileById.get(enrollment.user_id);
          return (
            <Text key={enrollment.id} style={{ color: colors.text }}>
              • {profile?.display_name ?? profile?.username ?? 'Student'}
            </Text>
          );
        })}
        {!students.data?.length ? (
          <Text style={{ color: colors.textMuted }}>No enrolled students yet.</Text>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Course notice</Text>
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
        <Input label="Title" value={noticeTitle} onChangeText={setNoticeTitle} />
        <Input
          label="Message"
          value={noticeBody}
          onChangeText={setNoticeBody}
          multiline
          numberOfLines={4}
        />
        <Button title="Publish notice" onPress={publishNotice} loading={working} />
        {(notices.data ?? [])
          .filter((notice) => notice.status === 'published')
          .map((notice) => (
            <View key={notice.id} style={styles.noticeRow}>
              <View style={styles.flex}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>{notice.title}</Text>
                <Text style={{ color: colors.textSecondary }}>{notice.body}</Text>
              </View>
              <Button
                title="Archive"
                variant="secondary"
                style={styles.small}
                onPress={async () => {
                  try {
                    await archiveCourseNotice(notice.id);
                    await refresh();
                  } catch (error) {
                    Alert.alert(
                      'Could not archive',
                      error instanceof Error ? error.message : 'Try again.'
                    );
                  }
                }}
              />
            </View>
          ))}
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Official assignments</Text>
        <Input label="Title" value={assignmentTitle} onChangeText={setAssignmentTitle} />
        <Input label="Description" value={assignmentDescription} onChangeText={setAssignmentDescription} multiline />
        <Input label="Due date" value={assignmentDue} onChangeText={setAssignmentDue} placeholder="2026-08-20T23:59" />
        <Button title="Publish assignment" onPress={publishAssignment} loading={working} />
        {(assignments.data ?? []).map((item) => <View key={item.id} style={styles.row}><View style={styles.flex}>
          <Text style={{ color: colors.text, fontWeight: '700' }}>{item.title}</Text>
          <Text style={{ color: colors.textMuted }}>{item.due_at ? new Date(item.due_at).toLocaleString() : 'No due date'}</Text>
        </View><Button title="Archive" variant="secondary" style={styles.small} onPress={async () => { try { await archiveCourseAssignment(item.id); await refresh(); } catch (error) { Alert.alert('Could not archive', error instanceof Error ? error.message : 'Try again.'); } }} /></View>)}
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Official exams</Text>
        <Input label="Title" value={examTitle} onChangeText={setExamTitle} />
        <Input label="Exam date" value={examAt} onChangeText={setExamAt} placeholder="2026-12-15T09:00" />
        <Input label="Location" value={examLocation} onChangeText={setExamLocation} />
        <Button title="Publish exam" onPress={publishExam} loading={working} />
        {(exams.data ?? []).map((item) => <View key={item.id} style={styles.row}><View style={styles.flex}>
          <Text style={{ color: colors.text, fontWeight: '700' }}>{item.title}</Text><Text style={{ color: colors.textMuted }}>{new Date(item.exam_at).toLocaleString()}</Text>
        </View><Button title="Archive" variant="secondary" style={styles.small} onPress={async () => { try { await archiveCourseExam(item.id); await refresh(); } catch (error) { Alert.alert('Could not archive', error instanceof Error ? error.message : 'Try again.'); } }} /></View>)}
      </Card>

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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  subtitle: { fontSize: FontSize.md, fontWeight: '800' },
  card: { gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  noticeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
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
