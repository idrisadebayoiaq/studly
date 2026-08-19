import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useRoles } from '@/contexts/RoleContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { useConfirmDialog } from '@/contexts/ConfirmDialogContext';
import {
  createStudentMilestone,
  createStudentProgression,
  deleteStudentMilestone,
  deleteStudentProgression,
  fetchMyMilestones,
  fetchMyProgressions,
  updateStudentMilestone,
  updateStudentProgression,
} from '@/services/results';
import { fetchInstitutionHierarchy } from '@/services/hierarchy';
import { SourceBadge, ChoiceSelector } from '@/components/results/ResultWidgets';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { FontSize, Spacing } from '@/constants/theme';
import type { AcademicMilestone, AcademicProgression, MilestoneType, ProgressionStatus } from '@/types/results';

const STATUSES: ProgressionStatus[] = ['in_progress', 'completed', 'repeated', 'withdrawn'];
const MILESTONE_TYPES: MilestoneType[] = [
  'admission',
  'level_completed',
  'graduation',
  'award',
  'honour',
  'other',
];

export default function AcademicJourneyScreen() {
  const { user } = useAuth();
  const { affiliations } = useRoles();
  const { colors } = useTheme();
  const message = useActionMessage();
  const dialog = useConfirmDialog();
  const queryClient = useQueryClient();
  const verified = affiliations.find((item) => item.status === 'verified' && item.affiliation_type === 'student');
  const institutionId = verified?.institution_id ?? null;
  const hierarchy = useQuery({
    queryKey: ['institution-hierarchy', institutionId],
    queryFn: () => fetchInstitutionHierarchy(institutionId!),
    enabled: Boolean(institutionId),
  });
  const progressions = useQuery({
    queryKey: ['progressions', user?.id],
    queryFn: () => fetchMyProgressions(user!.id),
    enabled: Boolean(user),
  });
  const milestones = useQuery({
    queryKey: ['milestones', user?.id],
    queryFn: () => fetchMyMilestones(user!.id),
    enabled: Boolean(user),
  });
  const [editingProgression, setEditingProgression] = useState<AcademicProgression | null>(null);
  const [programmeId, setProgrammeId] = useState<string | null>(verified?.programme_id ?? null);
  const [levelId, setLevelId] = useState<string | null>(verified?.level_id ?? null);
  const [sessionId, setSessionId] = useState<string | null>(verified?.academic_session_id ?? null);
  const [semesterId, setSemesterId] = useState<string | null>(verified?.semester_id ?? null);
  const [progressionStatus, setProgressionStatus] = useState<ProgressionStatus>('in_progress');
  const [startedOn, setStartedOn] = useState(new Date().toISOString().slice(0, 10));
  const [completedOn, setCompletedOn] = useState('');
  const [progressionNotes, setProgressionNotes] = useState('');
  const [editingMilestone, setEditingMilestone] = useState<AcademicMilestone | null>(null);
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneType, setMilestoneType] = useState<MilestoneType>('other');
  const [achievedOn, setAchievedOn] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const semesters = useMemo(
    () => hierarchy.data?.semesters.filter((item) => item.academic_session_id === sessionId) ?? [],
    [hierarchy.data?.semesters, sessionId]
  );

  useEffect(() => {
    if (!editingProgression) return;
    setProgrammeId(editingProgression.programme_id);
    setLevelId(editingProgression.level_id);
    setSessionId(editingProgression.academic_session_id);
    setSemesterId(editingProgression.semester_id);
    setProgressionStatus(editingProgression.progression_status);
    setStartedOn(editingProgression.started_on ?? '');
    setCompletedOn(editingProgression.completed_on ?? '');
    setProgressionNotes(editingProgression.notes ?? '');
  }, [editingProgression]);

  useEffect(() => {
    if (!editingMilestone) return;
    setMilestoneTitle(editingMilestone.title);
    setMilestoneType(editingMilestone.milestone_type);
    setAchievedOn(editingMilestone.achieved_on);
    setDescription(editingMilestone.description ?? '');
    setProgrammeId(editingMilestone.programme_id);
    setLevelId(editingMilestone.level_id);
    setSessionId(editingMilestone.academic_session_id);
    setSemesterId(editingMilestone.semester_id);
  }, [editingMilestone]);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['progressions'] }),
      queryClient.invalidateQueries({ queryKey: ['milestones'] }),
    ]);

  const saveProgression = async () => {
    if (!institutionId || !programmeId || !levelId || !sessionId || !semesterId) {
      return message.error('Select programme, level, session, and semester.');
    }
    setSaving(true);
    try {
      const input = {
        institution_id: institutionId,
        programme_id: programmeId,
        level_id: levelId,
        academic_session_id: sessionId,
        semester_id: semesterId,
        status: progressionStatus,
        started_on: startedOn || null,
        completed_on: completedOn || null,
        notes: progressionNotes || null,
      };
      if (editingProgression) await updateStudentProgression(editingProgression.id, input);
      else await createStudentProgression(input);
      setEditingProgression(null);
      setProgressionNotes('');
      await refresh();
      message.success('Progression saved', 'Marked student entered and unverified.');
    } catch (error) {
      message.error('Could not save progression', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const saveMilestone = async () => {
    if (!institutionId || !programmeId || !levelId || !sessionId || !semesterId) {
      return message.error('Select programme, level, session, and semester.');
    }
    if (!milestoneTitle.trim() || !achievedOn) return message.error('Enter a milestone title and date.');
    setSaving(true);
    try {
      const input = {
        institution_id: institutionId,
        programme_id: programmeId,
        level_id: levelId,
        academic_session_id: sessionId,
        semester_id: semesterId,
        milestone_type: milestoneType,
        title: milestoneTitle.trim(),
        achieved_on: achievedOn,
        description: description || null,
      };
      if (editingMilestone) await updateStudentMilestone(editingMilestone.id, input);
      else await createStudentMilestone(input);
      setEditingMilestone(null);
      setMilestoneTitle('');
      setDescription('');
      await refresh();
      message.success('Milestone saved', 'Marked student entered and unverified.');
    } catch (error) {
      message.error('Could not save milestone', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = (kind: 'progression' | 'milestone', id: string) =>
    dialog.confirm({
      title: `Delete ${kind}?`,
      destructive: true,
      onConfirm: async () => {
        try {
          if (kind === 'progression') await deleteStudentProgression(id);
          else await deleteStudentMilestone(id);
          await refresh();
          message.success(`${kind[0].toUpperCase()}${kind.slice(1)} deleted`);
        } catch (error) {
          message.error(`Could not delete ${kind}`, error instanceof Error ? error.message : 'Try again.');
        }
      },
    });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>Progression</Text>
      {(progressions.data ?? []).map((item) => (
        <Card key={item.id} style={styles.record}>
          <Text style={[styles.recordTitle, { color: colors.text }]}>
            {item.level_name ?? item.progression_status.replaceAll('_', ' ')}
          </Text>
          <Text style={{ color: colors.textSecondary }}>
            {item.session_name ?? 'Session'} · {item.progression_status.replaceAll('_', ' ')}
          </Text>
          <SourceBadge source={item.source_type} verificationStatus={item.verification_status} />
          {item.source_type === 'student_entered' ? (
            <View style={styles.actions}>
              <Button title="Edit" variant="secondary" onPress={() => setEditingProgression(item)} style={styles.flex} />
              <Button title="Delete" variant="danger" onPress={() => remove('progression', item.id)} style={styles.flex} />
            </View>
          ) : null}
        </Card>
      ))}
      <Card style={styles.form}>
        <Text style={[styles.formTitle, { color: colors.text }]}>
          {editingProgression ? 'Edit progression' : 'Add progression'}
        </Text>
        <ChoiceSelector
          title="Programme"
          items={(hierarchy.data?.programmes ?? []).map((item) => ({ id: item.id, label: item.name }))}
          selectedId={programmeId}
          onSelect={setProgrammeId}
        />
        <ChoiceSelector
          title="Level"
          items={(hierarchy.data?.levels ?? [])
            .filter((item) => !programmeId || item.programme_id === programmeId)
            .map((item) => ({ id: item.id, label: item.name }))}
          selectedId={levelId}
          onSelect={setLevelId}
        />
        <ChoiceSelector
          title="Session"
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
          title="Status"
          items={STATUSES.map((item) => ({ id: item, label: item.replaceAll('_', ' ') }))}
          selectedId={progressionStatus}
          onSelect={(id) => setProgressionStatus(id as ProgressionStatus)}
        />
        <Input label="Started on (YYYY-MM-DD)" value={startedOn} onChangeText={setStartedOn} />
        <Input label="Completed on (optional)" value={completedOn} onChangeText={setCompletedOn} />
        <Input label="Notes (optional)" value={progressionNotes} onChangeText={setProgressionNotes} multiline />
        <Button
          title={editingProgression ? 'Update progression' : 'Add progression'}
          onPress={saveProgression}
          loading={saving}
          disabled={!institutionId}
        />
        {editingProgression ? (
          <Button title="Cancel edit" variant="ghost" onPress={() => setEditingProgression(null)} />
        ) : null}
      </Card>

      <Text style={[styles.title, { color: colors.text }]}>Milestones</Text>
      {(milestones.data ?? []).map((item) => (
        <Card key={item.id} style={styles.record}>
          <Text style={[styles.recordTitle, { color: colors.text }]}>{item.title}</Text>
          <Text style={{ color: colors.textSecondary }}>
            {item.achieved_on} · {item.milestone_type.replaceAll('_', ' ')}
          </Text>
          {item.description ? <Text style={{ color: colors.textSecondary }}>{item.description}</Text> : null}
          <SourceBadge source={item.source_type} verificationStatus={item.verification_status} />
          {item.source_type === 'student_entered' ? (
            <View style={styles.actions}>
              <Button title="Edit" variant="secondary" onPress={() => setEditingMilestone(item)} style={styles.flex} />
              <Button title="Delete" variant="danger" onPress={() => remove('milestone', item.id)} style={styles.flex} />
            </View>
          ) : null}
        </Card>
      ))}
      <Card style={styles.form}>
        <Text style={[styles.formTitle, { color: colors.text }]}>{editingMilestone ? 'Edit milestone' : 'Add milestone'}</Text>
        <ChoiceSelector
          title="Type"
          items={MILESTONE_TYPES.map((item) => ({ id: item, label: item.replaceAll('_', ' ') }))}
          selectedId={milestoneType}
          onSelect={(id) => setMilestoneType(id as MilestoneType)}
        />
        <Input label="Title" value={milestoneTitle} onChangeText={setMilestoneTitle} />
        <Input label="Achieved date (YYYY-MM-DD)" value={achievedOn} onChangeText={setAchievedOn} />
        <Input label="Description (optional)" value={description} onChangeText={setDescription} multiline />
        <Button title={editingMilestone ? 'Update milestone' : 'Add milestone'} onPress={saveMilestone} loading={saving} />
        {editingMilestone ? (
          <Button title="Cancel edit" variant="ghost" onPress={() => setEditingMilestone(null)} />
        ) : null}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  record: { gap: Spacing.sm },
  recordTitle: { fontSize: FontSize.md, fontWeight: '800', textTransform: 'capitalize' },
  form: { gap: Spacing.md },
  formTitle: { fontSize: FontSize.lg, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
});
