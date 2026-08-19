import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useRoles } from '@/contexts/RoleContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import {
  fetchActiveInstitutions,
  requestAcademicAffiliation,
  type AffiliationType,
} from '@/services/roles';
import { FontSize, Radius, Spacing } from '@/constants/theme';

const AFFILIATION_TYPES: { id: AffiliationType; label: string }[] = [
  { id: 'student', label: 'Student' },
  { id: 'lecturer', label: 'Lecturer' },
  { id: 'staff', label: 'Staff' },
];

export default function AcademicAccessScreen() {
  const { user } = useAuth();
  const { roles, affiliations, activeRole, switchRole, refresh } = useRoles();
  const { colors } = useTheme();
  const router = useRouter();
  const [institutionId, setInstitutionId] = useState<string | null>(null);
  const [affiliationType, setAffiliationType] = useState<AffiliationType>('student');
  const [identifier, setIdentifier] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const institutionsQuery = useQuery({
    queryKey: ['active-institutions'],
    queryFn: fetchActiveInstitutions,
  });
  const selectedInstitution = useMemo(
    () => institutionsQuery.data?.find((institution) => institution.id === institutionId),
    [institutionId, institutionsQuery.data]
  );

  const submitRequest = async () => {
    if (!institutionId) {
      Alert.alert('Choose an institution', 'Select the institution you belong to.');
      return;
    }
    setSubmitting(true);
    try {
      await requestAcademicAffiliation({
        institutionId,
        affiliationType,
        institutionIdentifier: identifier,
      });
      await refresh();
      setIdentifier('');
      Alert.alert('Request submitted', 'An institution administrator must verify this affiliation.');
    } catch (error) {
      Alert.alert('Could not submit request', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text }]}>Academic access</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Roles shown here come from verified server records. Changing the active role only changes your workspace.
      </Text>
      <Button
        title="Browse or request institutions"
        variant="secondary"
        onPress={() => router.push('/institutions')}
      />

      <Card style={styles.card}>
        <View style={styles.statusRow}>
          <Ionicons
            name={user?.email_confirmed_at ? 'checkmark-circle' : 'alert-circle'}
            size={22}
            color={user?.email_confirmed_at ? colors.success : colors.warning}
          />
          <View style={styles.flex}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Account email</Text>
            <Text style={{ color: colors.textSecondary }}>
              {user?.email_confirmed_at ? 'Verified' : 'Verification required'}
            </Text>
          </View>
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Active workspace</Text>
        {roles.length ? (
          roles.map((assignment) => {
            const selected = activeRole?.id === assignment.id;
            return (
              <Pressable
                key={assignment.id}
                onPress={() => switchRole(assignment.id)}
                style={[
                  styles.option,
                  {
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: selected ? colors.surfaceSecondary : colors.surface,
                  },
                ]}>
                <View style={styles.flex}>
                  <Text style={[styles.optionTitle, { color: colors.text }]}>
                    {assignment.role.replaceAll('_', ' ')}
                  </Text>
                  <Text style={{ color: colors.textSecondary }}>
                    {assignment.institutions?.name ?? 'Studly platform'}
                  </Text>
                </View>
                <Ionicons
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={selected ? colors.primary : colors.textMuted}
                />
              </Pressable>
            );
          })
        ) : (
          <Text style={{ color: colors.textSecondary }}>
            No active academic role yet. Submit an affiliation request below.
          </Text>
        )}
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Verification status</Text>
        {affiliations.length ? (
          affiliations.map((affiliation) => (
            <View key={affiliation.id} style={[styles.statusItem, { borderBottomColor: colors.border }]}>
              <View style={styles.flex}>
                <Text style={[styles.optionTitle, { color: colors.text }]}>
                  {affiliation.institutions?.name ?? 'Institution'}
                </Text>
                <Text style={{ color: colors.textSecondary, textTransform: 'capitalize' }}>
                  {affiliation.affiliation_type}
                </Text>
              </View>
              <Text
                style={{
                  color:
                    affiliation.status === 'verified'
                      ? colors.success
                      : affiliation.status === 'rejected' || affiliation.status === 'suspended'
                        ? colors.error
                        : colors.warning,
                  fontWeight: '700',
                  textTransform: 'capitalize',
                }}>
                {affiliation.status}
              </Text>
            </View>
          ))
        ) : (
          <Text style={{ color: colors.textSecondary }}>No affiliation requests.</Text>
        )}
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Request affiliation</Text>
        <Text style={{ color: colors.textSecondary }}>
          Select an approved institution and provide an identifier if your institution uses one.
        </Text>

        <View style={styles.chips}>
          {AFFILIATION_TYPES.map((type) => (
            <Pressable
              key={type.id}
              onPress={() => setAffiliationType(type.id)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    affiliationType === type.id ? colors.primary : colors.surfaceSecondary,
                  borderColor: affiliationType === type.id ? colors.primary : colors.border,
                },
              ]}>
              <Text
                style={{
                  color: affiliationType === type.id ? colors.white : colors.text,
                  fontWeight: '700',
                }}>
                {type.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.label, { color: colors.textSecondary }]}>Institution</Text>
        {institutionsQuery.isLoading ? (
          <Text style={{ color: colors.textMuted }}>Loading institutions…</Text>
        ) : institutionsQuery.data?.length ? (
          <View style={styles.institutionList}>
            {institutionsQuery.data.map((institution) => (
              <Pressable
                key={institution.id}
                onPress={() => setInstitutionId(institution.id)}
                style={[
                  styles.option,
                  {
                    borderColor:
                      institutionId === institution.id ? colors.primary : colors.border,
                    backgroundColor: colors.surfaceSecondary,
                  },
                ]}>
                <View style={styles.flex}>
                  <Text style={[styles.optionTitle, { color: colors.text }]}>{institution.name}</Text>
                  <Text style={{ color: colors.textMuted }}>
                    {[institution.city, institution.country_code].filter(Boolean).join(', ')}
                  </Text>
                </View>
                {institutionId === institution.id ? (
                  <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
                ) : null}
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={{ color: colors.textMuted }}>
            No approved institutions are available yet.
          </Text>
        )}

        <Input
          label={`${selectedInstitution?.name ?? 'Institution'} identifier (optional)`}
          value={identifier}
          onChangeText={setIdentifier}
          placeholder="Student or staff ID"
          autoCapitalize="characters"
        />
        <Button
          title="Submit verification request"
          onPress={submitRequest}
          loading={submitting}
          disabled={!institutionId}
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xxl, fontWeight: '800' },
  subtitle: { fontSize: FontSize.md, lineHeight: 22 },
  card: { gap: Spacing.md },
  cardTitle: { fontSize: FontSize.lg, fontWeight: '800' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  optionTitle: { fontWeight: '700', textTransform: 'capitalize' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  label: { fontSize: FontSize.sm, fontWeight: '700' },
  institutionList: { gap: Spacing.sm },
});
