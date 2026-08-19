import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchInstitutionHierarchy } from '@/services/hierarchy';
import {
  createAcademicCourse,
  createCourseJoinCode,
  createCourseOffering,
  fetchInstitutionCourseAdminData,
} from '@/services/course-platform';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { FontSize, Radius, Spacing } from '@/constants/theme';

const JOIN_POLICIES = ['open', 'code', 'approval', 'admin_only'] as const;

export default function CourseAdministrationScreen() {
  const { institutionId } = useLocalSearchParams<{ institutionId: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const hierarchy = useQuery({
    queryKey: ['institution-hierarchy', institutionId],
    queryFn: () => fetchInstitutionHierarchy(institutionId),
    enabled: Boolean(institutionId),
  });
  const courseData = useQuery({
    queryKey: ['institution-course-admin', institutionId],
    queryFn: () => fetchInstitutionCourseAdminData(institutionId),
    enabled: Boolean(institutionId),
  });

  const [mode, setMode] = useState<'catalog' | 'offering'>('catalog');
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [credits, setCredits] = useState('');
  const [courseId, setCourseId] = useState<string | null>(null);
  const [programmeId, setProgrammeId] = useState<string | null>(null);
  const [levelId, setLevelId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [semesterId, setSemesterId] = useState<string | null>(null);
  const [section, setSection] = useState('');
  const [capacity, setCapacity] = useState('');
  const [joinPolicy, setJoinPolicy] = useState<(typeof JOIN_POLICIES)[number]>('approval');
  const [saving, setSaving] = useState(false);

  const data = hierarchy.data;
  const selectedProgramme = data?.programmes.find((item) => item.id === programmeId);
  const levels = useMemo(
    () => data?.levels.filter((item) => item.programme_id === programmeId) ?? [],
    [data?.levels, programmeId]
  );
  const semesters = useMemo(
    () => data?.semesters.filter((item) => item.academic_session_id === sessionId) ?? [],
    [data?.semesters, sessionId]
  );
  const availableCourses = useMemo(
    () =>
      (courseData.data?.courses ?? []).filter(
        (item) => !selectedProgramme || item.department_id === selectedProgramme.department_id
      ),
    [courseData.data?.courses, selectedProgramme]
  );

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['institution-course-admin', institutionId] });
  };

  const save = async () => {
    setSaving(true);
    try {
      if (mode === 'catalog') {
        if (!departmentId || !code.trim() || !title.trim()) {
          throw new Error('Select a department and enter the course code and title.');
        }
        await createAcademicCourse({
          institution_id: institutionId,
          department_id: departmentId,
          code: code.trim().toUpperCase(),
          title: title.trim(),
          description: description.trim() || null,
          credit_units: credits ? Number(credits) : null,
        });
        setCode('');
        setTitle('');
        setDescription('');
        setCredits('');
      } else {
        if (!courseId || !programmeId || !levelId || !sessionId || !semesterId) {
          throw new Error('Select the course, programme, level, session, and semester.');
        }
        await createCourseOffering({
          institution_id: institutionId,
          course_id: courseId,
          programme_id: programmeId,
          level_id: levelId,
          academic_session_id: sessionId,
          semester_id: semesterId,
          section: section.trim(),
          capacity: capacity ? Number(capacity) : null,
          join_policy: joinPolicy,
          status: 'open',
        });
        setSection('');
        setCapacity('');
      }
      await refresh();
      Alert.alert('Saved', mode === 'catalog' ? 'Catalog course created.' : 'Course offering opened.');
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const issueCode = async (offeringId: string) => {
    try {
      const expires = new Date(Date.now() + 30 * 86400000).toISOString();
      const plainCode = await createCourseJoinCode({
        offeringId,
        expiresAt: expires,
      });
      Alert.alert(
        'Join code created',
        `${plainCode}\n\nCopy this now. Only its secure hash is stored, and it expires in 30 days.`
      );
    } catch (error) {
      Alert.alert(
        'Could not create code',
        error instanceof Error ? error.message : 'Try again.'
      );
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>Courses and offerings</Text>
      <Text style={{ color: colors.textSecondary }}>
        Catalog codes are institution-scoped. Offerings bind them to a programme, level, session,
        and semester.
      </Text>

      <View style={styles.modeRow}>
        <Choice
          label="Catalog course"
          selected={mode === 'catalog'}
          onPress={() => setMode('catalog')}
          colors={colors}
        />
        <Choice
          label="Course offering"
          selected={mode === 'offering'}
          onPress={() => setMode('offering')}
          colors={colors}
        />
      </View>

      <Card style={styles.card}>
        {mode === 'catalog' ? (
          <>
            <Selector
              title="Department"
              items={(data?.departments ?? []).map((item) => ({ id: item.id, label: item.name }))}
              selectedId={departmentId}
              onSelect={setDepartmentId}
              colors={colors}
            />
            <Input label="Course code" value={code} onChangeText={setCode} autoCapitalize="characters" />
            <Input label="Course title" value={title} onChangeText={setTitle} />
            <Input label="Description (optional)" value={description} onChangeText={setDescription} multiline />
            <Input label="Credit units" value={credits} onChangeText={setCredits} keyboardType="decimal-pad" />
          </>
        ) : (
          <>
            <Selector
              title="Programme"
              items={(data?.programmes ?? []).map((item) => ({ id: item.id, label: item.name }))}
              selectedId={programmeId}
              onSelect={(id) => {
                setProgrammeId(id);
                setLevelId(null);
                setCourseId(null);
              }}
              colors={colors}
            />
            <Selector
              title="Catalog course"
              items={availableCourses.map((item) => ({
                id: item.id,
                label: `${item.code} · ${item.title}`,
              }))}
              selectedId={courseId}
              onSelect={setCourseId}
              colors={colors}
            />
            <Selector
              title="Level"
              items={levels.map((item) => ({ id: item.id, label: item.name }))}
              selectedId={levelId}
              onSelect={setLevelId}
              colors={colors}
            />
            <Selector
              title="Academic session"
              items={(data?.sessions ?? []).map((item) => ({ id: item.id, label: item.name }))}
              selectedId={sessionId}
              onSelect={(id) => {
                setSessionId(id);
                setSemesterId(null);
              }}
              colors={colors}
            />
            <Selector
              title="Semester"
              items={semesters.map((item) => ({ id: item.id, label: item.name }))}
              selectedId={semesterId}
              onSelect={setSemesterId}
              colors={colors}
            />
            <Input label="Section (optional)" value={section} onChangeText={setSection} />
            <Input label="Capacity (optional)" value={capacity} onChangeText={setCapacity} keyboardType="number-pad" />
            <Selector
              title="Enrollment policy"
              items={JOIN_POLICIES.map((item) => ({
                id: item,
                label: item.replace('_', ' '),
              }))}
              selectedId={joinPolicy}
              onSelect={(id) => setJoinPolicy(id as typeof joinPolicy)}
              colors={colors}
            />
          </>
        )}
        <Button
          title={mode === 'catalog' ? 'Create catalog course' : 'Open course offering'}
          onPress={save}
          loading={saving}
        />
      </Card>

      <Text style={[styles.subtitle, { color: colors.text }]}>Current offerings</Text>
      {(courseData.data?.offerings ?? []).map((offering) => (
        <Card key={offering.id} style={styles.offering}>
          <View style={styles.flex}>
            <Text style={{ color: colors.primary, fontWeight: '900' }}>
              {offering.academic_courses.code}
            </Text>
            <Text style={{ color: colors.text, fontWeight: '700' }}>
              {offering.academic_courses.title}
            </Text>
            <Text style={{ color: colors.textMuted, textTransform: 'capitalize' }}>
              {offering.programmes?.name} · {offering.levels?.name} · {offering.join_policy}
            </Text>
          </View>
          <View style={styles.actions}>
            {offering.join_policy === 'code' ? (
              <Button
                title="Issue code"
                variant="secondary"
                onPress={() => issueCode(offering.id)}
                style={styles.codeButton}
              />
            ) : null}
            <Button
              title="Manage"
              onPress={() =>
                router.push({
                  pathname: '/academic-admin/course/[offeringId]',
                  params: { offeringId: offering.id },
                })
              }
              style={styles.codeButton}
            />
          </View>
        </Card>
      ))}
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

function Selector({
  title,
  items,
  selectedId,
  onSelect,
  colors,
}: {
  title: string;
  items: { id: string; label: string }[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  return (
    <View style={styles.selector}>
      <Text style={{ color: colors.textSecondary, fontWeight: '700' }}>{title}</Text>
      <View style={styles.chips}>
        {items.map((item) => (
          <Choice
            key={item.id}
            label={item.label}
            selected={selectedId === item.id}
            onPress={() => onSelect(item.id)}
            colors={colors}
          />
        ))}
        {!items.length ? <Text style={{ color: colors.textMuted }}>No options available.</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xxl, fontWeight: '800' },
  subtitle: { fontSize: FontSize.lg, fontWeight: '800' },
  modeRow: { flexDirection: 'row', gap: Spacing.sm },
  card: { gap: Spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  choice: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  selector: { gap: Spacing.sm },
  offering: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  flex: { flex: 1 },
  actions: { gap: Spacing.sm },
  codeButton: { minHeight: 40, paddingHorizontal: Spacing.sm },
});
