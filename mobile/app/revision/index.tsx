import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext'; import { useTheme } from '@/contexts/ThemeContext';
import { fetchRevisionPlans } from '@/services/course-work';
import { Button } from '@/components/ui/Button'; import { Card } from '@/components/ui/Card'; import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';
export default function RevisionPlansScreen() {
  const { user } = useAuth(); const { colors } = useTheme(); const router = useRouter();
  const plans = useQuery({ queryKey: ['revision-plans', user?.id], queryFn: () => fetchRevisionPlans(user!.id), enabled: Boolean(user) });
  if (plans.isLoading) return <LoadingScreen />;
  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
    <View style={styles.header}><Text style={[styles.title, { color: colors.text }]}>Revision plans</Text><Button title="Add" onPress={() => router.push('/revision/create')} style={styles.add} /></View>
    {(plans.data ?? []).map((plan) => <Pressable key={plan.id} onPress={() => router.push(`/revision/${plan.id}`)}><Card style={styles.card}>
      <Text style={{ color: colors.text, fontWeight: '700', fontSize: FontSize.md }}>{plan.title}</Text>
      <Text style={{ color: colors.primary, textTransform: 'capitalize' }}>{plan.status}</Text>
      {plan.target_exam_at ? <Text style={{ color: colors.textMuted }}>Target {new Date(plan.target_exam_at).toLocaleString()}</Text> : null}
    </Card></Pressable>)}
    {!plans.data?.length ? <Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: 60 }}>No revision plans.</Text> : null}
  </ScrollView>;
}
const styles = StyleSheet.create({ content: { padding: Spacing.md, gap: Spacing.sm }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: FontSize.xl, fontWeight: '800' }, add: { minHeight: 40 }, card: { gap: Spacing.sm } });
