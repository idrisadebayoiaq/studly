import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { redeemCourseJoinCode } from '@/services/course-platform';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FontSize, Spacing } from '@/constants/theme';

export default function JoinCourseScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (code.trim().length < 8) {
      Alert.alert('Check the code', 'Enter the complete course join code.');
      return;
    }
    setSubmitting(true);
    try {
      const enrollment = await redeemCourseJoinCode(code);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-course-enrollments', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['course-catalog', user?.id] }),
      ]);
      Alert.alert('Course joined', 'The course is now available in My Courses.');
      router.replace(`/courses/${enrollment.course_offering_id}`);
    } catch (error) {
      Alert.alert(
        'Could not join course',
        error instanceof Error ? error.message : 'The code may be invalid or expired.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.text }]}>Join with a code</Text>
      <Text style={{ color: colors.textSecondary }}>
        Codes are issued by verified course staff and only work for offerings matching your
        institution, programme, and level.
      </Text>
      <Card style={styles.card}>
        <Input
          label="Course join code"
          value={code}
          onChangeText={(value) => setCode(value.toUpperCase().replace(/\s/g, ''))}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="A1B2C3D4E5F6"
          maxLength={32}
        />
        <Button title="Join course" onPress={submit} loading={submitting} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: Spacing.lg, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  card: { gap: Spacing.md },
});
