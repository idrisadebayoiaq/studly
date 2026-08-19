import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useRoles } from '@/contexts/RoleContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchInstitutionHierarchy } from '@/services/hierarchy';
import { fetchGradingScales } from '@/services/results';
import { calculateWeightedGPA, formatGPA, lookupGrade } from '@/lib/gpa-calculations';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ChoiceSelector } from './ResultWidgets';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import type { ResultItemInput, StudentResultSetInput } from '@/types/results';

const emptyItem = (): ResultItemInput => ({
  course_code: '',
  course_title: '',
  credit_units: 3,
  score: 0,
  course_offering_id: null,
});

export function ResultSetForm({
  initial,
  institutionId,
  onSubmit,
  submitTitle = 'Save result',
}: {
  initial?: StudentResultSetInput;
  institutionId?: string;
  onSubmit: (input: StudentResultSetInput) => Promise<void>;
  submitTitle?: string;
}) {
  const { colors } = useTheme();
  const { affiliations } = useRoles();
  const verified = affiliations.filter((item) => item.status === 'verified' && item.affiliation_type === 'student');
  const [affiliationId, setAffiliationId] = useState<string | null>(
    verified.find((item) => item.institution_id === institutionId)?.id ?? verified[0]?.id ?? null
  );
  const selectedAffiliation = verified.find((item) => item.id === affiliationId);
  const resolvedInstitutionId = institutionId ?? initial?.institution_id ?? selectedAffiliation?.institution_id ?? null;
  const [programmeId, setProgrammeId] = useState<string | null>(initial?.programme_id ?? selectedAffiliation?.programme_id ?? null);
  const [levelId, setLevelId] = useState<string | null>(initial?.level_id ?? selectedAffiliation?.level_id ?? null);
  const [sessionId, setSessionId] = useState<string | null>(
    initial?.academic_session_id ?? selectedAffiliation?.academic_session_id ?? null
  );
  const [semesterId, setSemesterId] = useState<string | null>(initial?.semester_id ?? selectedAffiliation?.semester_id ?? null);
  const [scaleId, setScaleId] = useState<string | null>(initial?.grading_scale_id ?? null);
  const [title, setTitle] = useState(initial?.title ?? 'Semester result');
  const [items, setItems] = useState<ResultItemInput[]>(initial?.items?.length ? initial.items : [emptyItem()]);
  const [saving, setSaving] = useState(false);

  const hierarchy = useQuery({
    queryKey: ['institution-hierarchy', resolvedInstitutionId],
    queryFn: () => fetchInstitutionHierarchy(resolvedInstitutionId!),
    enabled: Boolean(resolvedInstitutionId),
  });
  const scales = useQuery({
    queryKey: ['grading-scales', resolvedInstitutionId],
    queryFn: () => fetchGradingScales(resolvedInstitutionId),
    enabled: Boolean(resolvedInstitutionId),
  });

  useEffect(() => {
    if (!scaleId && scales.data?.length) {
      setScaleId(scales.data[0].id);
    }
  }, [scaleId, scales.data]);

  const semesters = useMemo(
    () => hierarchy.data?.semesters.filter((item) => item.academic_session_id === sessionId) ?? [],
    [hierarchy.data?.semesters, sessionId]
  );
  const levels = useMemo(
    () => hierarchy.data?.levels.filter((item) => !programmeId || item.programme_id === programmeId) ?? [],
    [hierarchy.data?.levels, programmeId]
  );
  const selectedScale = scales.data?.find((scale) => scale.id === scaleId);
  const preview = calculateWeightedGPA(items, selectedScale?.bands ?? []);

  const updateItem = (index: number, patch: Partial<ResultItemInput>) => {
    setItems((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  };

  const submit = async () => {
    if (!resolvedInstitutionId || !programmeId || !levelId || !sessionId || !semesterId || !scaleId) {
      throw new Error('Select institution scope, session, semester, and grading scale.');
    }
    if (!title.trim()) throw new Error('Enter a result title.');
    if (
      items.some(
        (item) =>
          !item.course_code.trim() ||
          !item.course_title.trim() ||
          item.credit_units <= 0 ||
          item.score < 0 ||
          item.score > 100
      )
    ) {
      throw new Error('Every course needs a code, title, positive credits, and a score from 0 to 100.');
    }
    setSaving(true);
    try {
      await onSubmit({
        institution_id: resolvedInstitutionId,
        programme_id: programmeId,
        level_id: levelId,
        academic_session_id: sessionId,
        semester_id: semesterId,
        grading_scale_id: scaleId,
        title: title.trim(),
        items: items.map((item) => ({
          ...item,
          course_code: item.course_code.trim().toUpperCase(),
          course_title: item.course_title.trim(),
          credit_units: Number(item.credit_units),
          score: Number(item.score),
        })),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      {!institutionId ? (
        <ChoiceSelector
          title="Verified student affiliation"
          items={verified.map((item) => ({ id: item.id, label: item.institutions?.name ?? 'Institution' }))}
          selectedId={affiliationId}
          onSelect={(id) => {
            const next = verified.find((item) => item.id === id);
            setAffiliationId(id);
            setProgrammeId(next?.programme_id ?? null);
            setLevelId(next?.level_id ?? null);
            setSessionId(next?.academic_session_id ?? null);
            setSemesterId(next?.semester_id ?? null);
          }}
        />
      ) : null}
      <Input label="Result title" value={title} onChangeText={setTitle} />
      <ChoiceSelector
        title="Programme"
        items={(hierarchy.data?.programmes ?? []).map((item) => ({ id: item.id, label: item.name }))}
        selectedId={programmeId}
        onSelect={(id) => {
          setProgrammeId(id);
          setLevelId(null);
        }}
      />
      <ChoiceSelector
        title="Level"
        items={levels.map((item) => ({ id: item.id, label: item.name }))}
        selectedId={levelId}
        onSelect={setLevelId}
      />
      <ChoiceSelector
        title="Academic session"
        items={(hierarchy.data?.sessions ?? []).map((item) => ({ id: item.id, label: item.name }))}
        selectedId={sessionId}
        onSelect={(id) => {
          setSessionId(id);
          setSemesterId(null);
        }}
      />
      <ChoiceSelector
        title="Semester"
        items={semesters.map((item) => ({ id: item.id, label: item.name }))}
        selectedId={semesterId}
        onSelect={setSemesterId}
      />
      <ChoiceSelector
        title="Grading scale"
        items={(scales.data ?? []).map((scale) => ({
          id: scale.id,
          label: `${scale.name} (${Number(scale.max_grade_points).toFixed(1)})`,
        }))}
        selectedId={scaleId}
        onSelect={setScaleId}
      />

      <Text style={[styles.heading, { color: colors.text }]}>Courses</Text>
      {items.map((item, index) => {
        const band = lookupGrade(Number(item.score), selectedScale?.bands ?? []);
        return (
          <Card key={index} style={styles.itemCard}>
            <View style={styles.itemHeader}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>Course {index + 1}</Text>
              {items.length > 1 ? (
                <Pressable
                  accessibilityLabel={`Remove course ${index + 1}`}
                  onPress={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                  style={styles.iconButton}>
                  <Ionicons name="trash-outline" size={20} color={colors.error} />
                </Pressable>
              ) : null}
            </View>
            <Input
              label="Course code"
              value={item.course_code}
              onChangeText={(value) => updateItem(index, { course_code: value })}
              autoCapitalize="characters"
            />
            <Input
              label="Course title"
              value={item.course_title}
              onChangeText={(value) => updateItem(index, { course_title: value })}
            />
            <View style={styles.numericRow}>
              <Input
                style={styles.numeric}
                label="Credits"
                value={String(item.credit_units)}
                onChangeText={(value) => updateItem(index, { credit_units: Number(value) || 0 })}
                keyboardType="decimal-pad"
              />
              <Input
                style={styles.numeric}
                label="Score"
                value={String(item.score)}
                onChangeText={(value) => updateItem(index, { score: Number(value) || 0 })}
                keyboardType="decimal-pad"
              />
            </View>
            <Text style={{ color: colors.textSecondary }}>
              Display grade:{' '}
              {band ? `${band.letter_grade} · ${band.grade_points.toFixed(2)} points` : 'No matching band'}
            </Text>
          </Card>
        );
      })}
      <Button title="Add another course" variant="secondary" onPress={() => setItems((current) => [...current, emptyItem()])} />
      <Card style={styles.preview}>
        <Text style={{ color: colors.textSecondary }}>Client preview — server calculation is authoritative</Text>
        <Text style={[styles.gpa, { color: colors.primary }]}>
          {formatGPA(preview.gpa)} / {selectedScale ? Number(selectedScale.max_grade_points).toFixed(2) : '—'}
        </Text>
        <Text style={{ color: colors.textSecondary }}>{preview.totalCredits} total credits</Text>
      </Card>
      <Button title={submitTitle} onPress={submit} loading={saving} disabled={!resolvedInstitutionId} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.md },
  heading: { fontSize: FontSize.lg, fontWeight: '800' },
  itemCard: { gap: Spacing.sm },
  itemHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.full },
  numericRow: { flexDirection: 'row', gap: Spacing.sm },
  numeric: { flex: 1 },
  preview: { alignItems: 'center', gap: Spacing.xs },
  gpa: { fontSize: FontSize.xxl, fontWeight: '900' },
});
