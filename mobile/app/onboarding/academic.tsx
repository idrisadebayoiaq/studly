import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useRoles } from '@/contexts/RoleContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FontSize, Radius, Spacing } from '@/constants/theme';

export default function AcademicOnboardingScreen() {
  const { user } = useAuth();
  const { affiliations, roles, refresh, loading } = useRoles();
  const { colors } = useTheme();
  const router = useRouter();
  const verifiedAffiliation = affiliations.find((item) => item.status === 'verified');
  const pendingAffiliation = affiliations.find((item) => item.status === 'pending');
  const ready = Boolean(verifiedAffiliation || roles.length);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <View style={[styles.heroIcon, { backgroundColor: colors.surfaceSecondary }]}>
        <Ionicons name="school" size={38} color={colors.primary} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>Set up your academic workspace</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Studly uses verified institution access to keep courses, people, and official updates correctly scoped.
      </Text>

      <Card style={styles.card}>
        <Step
          label="Email verified"
          complete={Boolean(user?.email_confirmed_at)}
          colors={colors}
        />
        <Step
          label="Institution selected"
          complete={affiliations.length > 0}
          colors={colors}
        />
        <Step
          label="Academic affiliation verified"
          complete={ready}
          pending={Boolean(pendingAffiliation)}
          colors={colors}
        />
      </Card>

      {pendingAffiliation ? (
        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Verification pending</Text>
          <Text style={{ color: colors.textSecondary }}>
            {pendingAffiliation.institutions?.name ?? 'Your institution'} must verify your{' '}
            {pendingAffiliation.affiliation_type} affiliation.
          </Text>
          <Button title="Check status" variant="secondary" onPress={refresh} loading={loading} />
        </Card>
      ) : null}

      {!affiliations.length ? (
        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Choose your institution</Text>
          <Text style={{ color: colors.textSecondary }}>
            Search verified institutions or request one if it is not listed.
          </Text>
          <Button title="Browse institutions" onPress={() => router.push('/institutions')} />
          <Button
            title="Request academic affiliation"
            variant="secondary"
            onPress={() => router.push('/settings/academic-access')}
          />
        </Card>
      ) : null}

      {ready ? (
        <Button title="Open my dashboard" onPress={() => router.replace('/(tabs)')} />
      ) : null}
    </ScrollView>
  );
}

function Step({
  label,
  complete,
  pending,
  colors,
}: {
  label: string;
  complete: boolean;
  pending?: boolean;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  return (
    <View style={styles.step}>
      <Ionicons
        name={complete ? 'checkmark-circle' : pending ? 'time' : 'ellipse-outline'}
        size={23}
        color={complete ? colors.success : pending ? colors.warning : colors.textMuted}
      />
      <Text style={{ color: colors.text, fontWeight: '700', flex: 1 }}>{label}</Text>
      <Text
        style={{
          color: complete ? colors.success : pending ? colors.warning : colors.textMuted,
          fontSize: FontSize.sm,
          fontWeight: '700',
        }}>
        {complete ? 'Complete' : pending ? 'Pending' : 'Required'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.md,
  },
  heroIcon: {
    width: 72,
    height: 72,
    borderRadius: Radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  title: { fontSize: FontSize.xxl, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: FontSize.md, lineHeight: 22, textAlign: 'center' },
  card: { gap: Spacing.md },
  cardTitle: { fontSize: FontSize.lg, fontWeight: '800' },
  step: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
