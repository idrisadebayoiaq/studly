import { useMemo } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
  fetchCourseMaterials,
  fetchCourseMeetings,
  fetchCourseNotices,
  fetchCourseOffering,
  fetchCourseStaff,
  fetchMyCourseEnrollments,
  getCourseMaterialUrl,
  requestCourseEnrollment,
  withdrawCourseEnrollment,
} from '@/services/course-platform';
import { fetchCourseAssignments, fetchCourseExams } from '@/services/course-work';
import {
  getCourseAcademicSpaceId,
  getOrCreateCourseConversation,
} from '@/services/academic-community';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function CourseOfferingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors, fontSize: fs } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  const offering = useQuery({
    queryKey: ['course-offering', id],
    queryFn: () => fetchCourseOffering(id!),
    enabled: Boolean(id),
  });
  const enrollments = useQuery({
    queryKey: ['my-course-enrollments', user?.id],
    queryFn: () => fetchMyCourseEnrollments(user!.id),
    enabled: Boolean(user),
  });
  const enrollment = useMemo(
    () => enrollments.data?.find((item) => item.course_offering_id === id),
    [enrollments.data, id]
  );
  const canAccess = enrollment?.status === 'enrolled';
  const materials = useQuery({
    queryKey: ['course-materials', id],
    queryFn: () => fetchCourseMaterials(id!),
    enabled: Boolean(id && canAccess),
  });
  const meetings = useQuery({
    queryKey: ['course-meetings', id],
    queryFn: () => fetchCourseMeetings(id!),
    enabled: Boolean(id && canAccess),
  });
  const notices = useQuery({
    queryKey: ['course-notices', id],
    queryFn: () => fetchCourseNotices(id!),
    enabled: Boolean(id && canAccess),
  });
  const staff = useQuery({
    queryKey: ['course-staff', id],
    queryFn: () => fetchCourseStaff(id!),
    enabled: Boolean(id && canAccess),
  });
  const assignments = useQuery({
    queryKey: ['course-assignments', id],
    queryFn: () => fetchCourseAssignments(id!),
    enabled: Boolean(id && canAccess),
  });
  const exams = useQuery({
    queryKey: ['course-exams', id],
    queryFn: () => fetchCourseExams(id!),
    enabled: Boolean(id && canAccess),
  });

  const enroll = useMutation({
    mutationFn: () => requestCourseEnrollment(id!),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['my-course-enrollments', user?.id] });
      Alert.alert(
        result.status === 'enrolled' ? 'Course joined' : 'Request sent',
        result.status === 'enrolled'
          ? 'This course is now in My Courses.'
          : 'Course staff will review your enrollment request.'
      );
    },
    onError: (error) =>
      Alert.alert(
        'Could not enroll',
        error instanceof Error ? error.message : 'Try again.'
      ),
  });

  const withdraw = useMutation({
    mutationFn: () => withdrawCourseEnrollment(enrollment!.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['my-course-enrollments', user?.id] });
      Alert.alert('Enrollment withdrawn', 'You can rejoin later if the offering remains open.');
    },
    onError: (error) =>
      Alert.alert(
        'Could not withdraw',
        error instanceof Error ? error.message : 'Try again.'
      ),
  });

  const openMaterial = async (material: NonNullable<typeof materials.data>[number]) => {
    try {
      const url = await getCourseMaterialUrl(material);
      await Linking.openURL(url);
    } catch (error) {
      Alert.alert(
        'Could not open material',
        error instanceof Error ? error.message : 'Try again.'
      );
    }
  };

  if (offering.isLoading || enrollments.isLoading) return <LoadingScreen />;
  if (offering.error || !offering.data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>This course offering is unavailable.</Text>
        <Button title="Back to courses" onPress={() => router.replace('/courses')} />
      </View>
    );
  }

  const course = offering.data;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <View style={[styles.hero, { backgroundColor: colors.primary }]}>
        <Text style={[styles.code, { color: colors.white }]}>
          {course.academic_courses.code}
        </Text>
        <Text style={[styles.title, { color: colors.white, fontSize: fs.xl }]}>
          {course.academic_courses.title}
        </Text>
        <Text style={{ color: colors.white }}>
          {course.programmes?.name} · {course.levels?.name}
          {course.section ? ` · ${course.section}` : ''}
        </Text>
      </View>

      <Card style={styles.card}>
        <Info label="Session" value={course.academic_sessions?.name} colors={colors} />
        <Info label="Semester" value={course.semesters?.name} colors={colors} />
        <Info
          label="Credit units"
          value={course.academic_courses.credit_units?.toString()}
          colors={colors}
        />
        <Info
          label="Enrollment"
          value={enrollment?.status ?? course.join_policy.replace('_', ' ')}
          colors={colors}
        />
        {course.academic_courses.description ? (
          <Text style={{ color: colors.textSecondary, marginTop: Spacing.sm }}>
            {course.academic_courses.description}
          </Text>
        ) : null}
      </Card>

      {!enrollment ? (
        course.join_policy === 'code' ? (
          <Button title="Enter join code" onPress={() => router.push('/courses/join')} />
        ) : course.join_policy === 'admin_only' ? (
          <Card>
            <Text style={{ color: colors.textSecondary }}>
              Enrollment is managed by your institution.
            </Text>
          </Card>
        ) : (
          <Button
            title={course.join_policy === 'open' ? 'Join course' : 'Request enrollment'}
            onPress={() => enroll.mutate()}
            loading={enroll.isPending}
          />
        )
      ) : enrollment.status === 'requested' ? (
        <Card style={styles.card}>
          <Text style={{ color: colors.warning, fontWeight: '700' }}>
            Enrollment request pending
          </Text>
          <Button
            title="Withdraw request"
            variant="secondary"
            onPress={() => withdraw.mutate()}
            loading={withdraw.isPending}
          />
        </Card>
      ) : enrollment.status === 'enrolled' ? (
        <Button
          title="Withdraw from course"
          variant="secondary"
          onPress={() =>
            Alert.alert('Withdraw?', 'You will lose access to materials and schedule.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Withdraw', style: 'destructive', onPress: () => withdraw.mutate() },
            ])
          }
          loading={withdraw.isPending}
        />
      ) : null}

      {canAccess ? (
        <View style={styles.actionRow}>
          <Button
            title="Course community"
            onPress={async () => {
              try {
                const spaceId = await getCourseAcademicSpaceId(id!);
                router.push(`/academic-community/${spaceId}`);
              } catch (error) {
                Alert.alert(
                  'Community unavailable',
                  error instanceof Error ? error.message : 'Try again.'
                );
              }
            }}
            style={styles.flex}
          />
          <Button
            title="Course chat"
            variant="secondary"
            onPress={async () => {
              try {
                const conversationId = await getOrCreateCourseConversation(id!);
                router.push(`/chat/${conversationId}`);
              } catch (error) {
                Alert.alert(
                  'Chat unavailable',
                  error instanceof Error ? error.message : 'Try again.'
                );
              }
            }}
            style={styles.flex}
          />
        </View>
      ) : null}

      {canAccess ? (
        <>
          <Section title="Notices" colors={colors}>
            {(notices.data ?? [])
              .filter((notice) => notice.status === 'published')
              .map((notice) => (
                <View key={notice.id} style={styles.row}>
                  <Ionicons name="megaphone-outline" size={18} color={colors.primary} />
                  <View style={styles.flex}>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{notice.title}</Text>
                    <Text style={{ color: colors.textSecondary }}>{notice.body}</Text>
                  </View>
                </View>
              ))}
            {!notices.data?.some((notice) => notice.status === 'published') ? (
              <Text style={{ color: colors.textMuted }}>No course notices yet.</Text>
            ) : null}
          </Section>

          <Section title="Schedule" colors={colors}>
            {(meetings.data ?? []).map((meeting) => (
              <View key={meeting.id} style={styles.row}>
                <Ionicons name="time-outline" size={18} color={colors.primary} />
                <View style={styles.flex}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>
                    {DAY_NAMES[meeting.day_of_week]} · {meeting.start_time.slice(0, 5)}–
                    {meeting.end_time.slice(0, 5)}
                  </Text>
                  <Text style={{ color: colors.textMuted }}>
                    {meeting.meeting_type}
                    {meeting.room ? ` · ${meeting.room}` : ''} · {meeting.timezone}
                  </Text>
                </View>
              </View>
            ))}
            {!meetings.data?.length ? (
              <Text style={{ color: colors.textMuted }}>No official meetings published.</Text>
            ) : null}
          </Section>

          <Section title="Materials" colors={colors}>
            {(materials.data ?? []).map((material) => (
              <Pressable
                key={material.id}
                onPress={() => openMaterial(material)}
                style={styles.row}>
                <Ionicons name="document-attach-outline" size={20} color={colors.primary} />
                <View style={styles.flex}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>
                    {material.title}
                  </Text>
                  <Text style={{ color: colors.textMuted }}>
                    {material.material_type} · Private 15-minute link
                  </Text>
                </View>
                <Ionicons name="open-outline" size={18} color={colors.textMuted} />
              </Pressable>
            ))}
            {!materials.data?.length ? (
              <Text style={{ color: colors.textMuted }}>No materials published yet.</Text>
            ) : null}
          </Section>

          <Section title="Official assignments" colors={colors}>
            {(assignments.data ?? []).map((assignment) => (
              <Pressable key={assignment.id} style={styles.row} onPress={() => router.push(`/assignments/${assignment.id}`)}>
                <Ionicons name="document-text-outline" size={20} color={colors.primary} />
                <View style={styles.flex}><Text style={{ color: colors.text, fontWeight: '700' }}>{assignment.title}</Text>
                  <Text style={{ color: colors.textMuted }}>{assignment.due_at ? `Due ${new Date(assignment.due_at).toLocaleString()}` : 'No due date'}</Text></View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Pressable>
            ))}
            {!assignments.data?.length ? <Text style={{ color: colors.textMuted }}>No assignments published.</Text> : null}
          </Section>

          <Section title="Official exams" colors={colors}>
            {(exams.data ?? []).map((exam) => (
              <Pressable key={exam.id} style={styles.row} onPress={() => router.push(`/exams/official/${exam.id}`)}>
                <Ionicons name="calendar-outline" size={20} color={colors.primary} />
                <View style={styles.flex}><Text style={{ color: colors.text, fontWeight: '700' }}>{exam.title}</Text>
                  <Text style={{ color: colors.textMuted }}>{new Date(exam.exam_at).toLocaleString()}</Text></View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Pressable>
            ))}
            {!exams.data?.length ? <Text style={{ color: colors.textMuted }}>No exams published.</Text> : null}
          </Section>

          <Section title="Course team" colors={colors}>
            {(staff.data ?? []).map((member) => (
              <Text key={member.id} style={{ color: colors.text, textTransform: 'capitalize' }}>
                {member.staff_role.replace('_', ' ')}
              </Text>
            ))}
            {!staff.data?.length ? (
              <Text style={{ color: colors.textMuted }}>No course staff assigned yet.</Text>
            ) : null}
          </Section>
        </>
      ) : null}
    </ScrollView>
  );
}

function Info({
  label,
  value,
  colors,
}: {
  label: string;
  value?: string | null;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  if (!value) return null;
  return (
    <View style={styles.info}>
      <Text style={{ color: colors.textMuted }}>{label}</Text>
      <Text style={{ color: colors.text, fontWeight: '700', textTransform: 'capitalize' }}>
        {value}
      </Text>
    </View>
  );
}

function Section({
  title,
  children,
  colors,
}: {
  title: string;
  children: React.ReactNode;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  return (
    <Card style={styles.card}>
      <Text style={{ color: colors.text, fontSize: FontSize.md, fontWeight: '800' }}>{title}</Text>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl * 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  hero: { padding: Spacing.lg, borderRadius: Radius.lg, gap: Spacing.xs },
  code: { fontSize: FontSize.md, fontWeight: '900' },
  title: { fontWeight: '800' },
  card: { gap: Spacing.md },
  actionRow: { flexDirection: 'row', gap: Spacing.sm },
  info: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
});
