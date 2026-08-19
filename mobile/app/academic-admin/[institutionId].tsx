import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import {
  createAcademicSession,
  createDepartment,
  createFaculty,
  createLevel,
  createProgramme,
  createSemester,
  fetchInstitutionHierarchy,
} from '@/services/hierarchy';
import { FontSize, Radius, Spacing } from '@/constants/theme';

type EntityKind = 'faculty' | 'department' | 'programme' | 'level' | 'session' | 'semester';

const KINDS: { id: EntityKind; label: string }[] = [
  { id: 'faculty', label: 'Faculty' },
  { id: 'department', label: 'Department' },
  { id: 'programme', label: 'Programme' },
  { id: 'level', label: 'Level' },
  { id: 'session', label: 'Session' },
  { id: 'semester', label: 'Semester' },
];

export default function InstitutionHierarchyScreen() {
  const { institutionId } = useLocalSearchParams<{ institutionId: string }>();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const hierarchy = useQuery({
    queryKey: ['institution-hierarchy', institutionId],
    queryFn: () => fetchInstitutionHierarchy(institutionId),
    enabled: Boolean(institutionId),
  });
  const [kind, setKind] = useState<EntityKind>('faculty');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [awardType, setAwardType] = useState('');
  const [ordinal, setOrdinal] = useState('1');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [facultyId, setFacultyId] = useState<string | null>(null);
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [programmeId, setProgrammeId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const data = hierarchy.data;

  const visibleDepartments = useMemo(
    () => data?.departments.filter((department) => !facultyId || department.faculty_id === facultyId) ?? [],
    [data?.departments, facultyId]
  );

  const reset = () => {
    setName('');
    setCode('');
    setAwardType('');
    setOrdinal('1');
    setStartDate('');
    setEndDate('');
  };

  const submit = async () => {
    if (!name.trim()) {
      Alert.alert('Name required', `Enter the ${kind} name.`);
      return;
    }
    setSaving(true);
    try {
      if (kind === 'faculty') {
        await createFaculty({ institution_id: institutionId, name: name.trim(), code: code.trim() || null });
      } else if (kind === 'department') {
        if (!facultyId) throw new Error('Select a faculty.');
        await createDepartment({
          institution_id: institutionId,
          faculty_id: facultyId,
          name: name.trim(),
          code: code.trim() || null,
        });
      } else if (kind === 'programme') {
        if (!facultyId || !departmentId) throw new Error('Select a faculty and department.');
        await createProgramme({
          institution_id: institutionId,
          faculty_id: facultyId,
          department_id: departmentId,
          name: name.trim(),
          code: code.trim() || null,
          award_type: awardType.trim() || null,
        });
      } else if (kind === 'level') {
        if (!programmeId) throw new Error('Select a programme.');
        await createLevel({
          institution_id: institutionId,
          programme_id: programmeId,
          name: name.trim(),
          ordinal: Number(ordinal),
        });
      } else if (kind === 'session') {
        if (!startDate || !endDate) throw new Error('Enter start and end dates.');
        await createAcademicSession({
          institution_id: institutionId,
          name: name.trim(),
          starts_on: startDate,
          ends_on: endDate,
        });
      } else {
        if (!sessionId || !startDate || !endDate) {
          throw new Error('Select a session and enter start/end dates.');
        }
        await createSemester({
          institution_id: institutionId,
          academic_session_id: sessionId,
          name: name.trim(),
          ordinal: Number(ordinal),
          starts_on: startDate,
          ends_on: endDate,
        });
      }
      await queryClient.invalidateQueries({ queryKey: ['institution-hierarchy', institutionId] });
      reset();
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>
        {data?.institution?.name ?? 'Institution structure'}
      </Text>
      <Text style={{ color: colors.textSecondary }}>
        Build the hierarchy in order: faculty, department, programme, level, session, semester.
      </Text>

      <Card style={styles.card}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Add structure</Text>
        <View style={styles.chips}>
          {KINDS.map((item) => (
            <Choice
              key={item.id}
              label={item.label}
              selected={kind === item.id}
              onPress={() => setKind(item.id)}
              colors={colors}
            />
          ))}
        </View>

        {(kind === 'department' || kind === 'programme') && data?.faculties.length ? (
          <Selector
            title="Faculty"
            items={data.faculties.map((item) => ({ id: item.id, label: item.name }))}
            selectedId={facultyId}
            onSelect={(id) => {
              setFacultyId(id);
              setDepartmentId(null);
            }}
            colors={colors}
          />
        ) : null}
        {kind === 'programme' && visibleDepartments.length ? (
          <Selector
            title="Department"
            items={visibleDepartments.map((item) => ({ id: item.id, label: item.name }))}
            selectedId={departmentId}
            onSelect={setDepartmentId}
            colors={colors}
          />
        ) : null}
        {kind === 'level' && data?.programmes.length ? (
          <Selector
            title="Programme"
            items={data.programmes.map((item) => ({ id: item.id, label: item.name }))}
            selectedId={programmeId}
            onSelect={setProgrammeId}
            colors={colors}
          />
        ) : null}
        {kind === 'semester' && data?.sessions.length ? (
          <Selector
            title="Academic session"
            items={data.sessions.map((item) => ({ id: item.id, label: item.name }))}
            selectedId={sessionId}
            onSelect={setSessionId}
            colors={colors}
          />
        ) : null}

        <Input label={`${KINDS.find((item) => item.id === kind)?.label} name`} value={name} onChangeText={setName} />
        {['faculty', 'department', 'programme'].includes(kind) ? (
          <Input label="Code (optional)" value={code} onChangeText={setCode} autoCapitalize="characters" />
        ) : null}
        {kind === 'programme' ? (
          <Input label="Award type (optional)" value={awardType} onChangeText={setAwardType} placeholder="BSc" />
        ) : null}
        {kind === 'level' || kind === 'semester' ? (
          <Input label="Order" value={ordinal} onChangeText={setOrdinal} keyboardType="number-pad" />
        ) : null}
        {kind === 'session' || kind === 'semester' ? (
          <>
            <Input label="Start date" value={startDate} onChangeText={setStartDate} placeholder="2026-09-01" />
            <Input label="End date" value={endDate} onChangeText={setEndDate} placeholder="2027-06-30" />
          </>
        ) : null}
        <Button title={`Add ${kind}`} onPress={submit} loading={saving} />
      </Card>

      {data ? (
        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Current structure</Text>
          <Count label="Faculties" count={data.faculties.length} color={colors.textSecondary} />
          <Count label="Departments" count={data.departments.length} color={colors.textSecondary} />
          <Count label="Programmes" count={data.programmes.length} color={colors.textSecondary} />
          <Count label="Levels" count={data.levels.length} color={colors.textSecondary} />
          <Count label="Academic sessions" count={data.sessions.length} color={colors.textSecondary} />
          <Count label="Semesters" count={data.semesters.length} color={colors.textSecondary} />
        </Card>
      ) : null}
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
        styles.chip,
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
      </View>
    </View>
  );
}

function Count({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <View style={styles.count}>
      <Text style={{ color }}>{label}</Text>
      <Text style={{ color, fontWeight: '800' }}>{count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  card: { gap: Spacing.md },
  cardTitle: { fontSize: FontSize.lg, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  selector: { gap: Spacing.sm },
  count: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: Spacing.xs },
});
