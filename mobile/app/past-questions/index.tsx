import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'; import { useRouter } from 'expo-router'; import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext'; import { useTheme } from '@/contexts/ThemeContext'; import { fetchPastQuestions } from '@/services/course-work';
import { Button } from '@/components/ui/Button'; import { Card } from '@/components/ui/Card'; import { LoadingScreen } from '@/components/ui/LoadingScreen'; import { FontSize, Spacing } from '@/constants/theme';
export default function PastQuestionsScreen() {
  const { user } = useAuth(); const { colors } = useTheme(); const router = useRouter();
  const questions = useQuery({ queryKey: ['past-questions', user?.id], queryFn: () => fetchPastQuestions(user!.id), enabled: Boolean(user) });
  if (questions.isLoading) return <LoadingScreen />;
  return <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
    <View style={styles.header}><Text style={[styles.title, { color: colors.text }]}>Past questions</Text><Button title="Add" style={styles.add} onPress={() => router.push('/past-questions/create')} /></View>
    {(questions.data ?? []).map((item) => <Pressable key={item.id} onPress={() => router.push(`/past-questions/${item.id}`)}><Card style={styles.card}>
      <Text style={{ color: colors.text, fontWeight: '700' }}>{item.title}</Text><Text style={{ color: colors.textMuted }}>{item.exam_year ?? 'Year not set'}</Text>
      {item.question_text ? <Text style={{ color: colors.textSecondary }} numberOfLines={2}>{item.question_text}</Text> : null}
    </Card></Pressable>)}
    {!questions.data?.length ? <Text style={{ color: colors.textMuted, textAlign: 'center', marginTop: 60 }}>No past questions.</Text> : null}
  </ScrollView>;
}
const styles = StyleSheet.create({ content: { padding: Spacing.md, gap: Spacing.sm }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: FontSize.xl, fontWeight: '800' }, add: { minHeight: 40 }, card: { gap: Spacing.sm } });
