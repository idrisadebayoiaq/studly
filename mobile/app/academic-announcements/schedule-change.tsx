import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import {
  changeCourseSchedule,
  fetchCourseMeeting,
} from '@/services/academic-announcements';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function ScheduleChangeScreen() {
  const { meetingId } = useLocalSearchParams<{ meetingId: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const meeting = useQuery({
    queryKey: ['course-meeting', meetingId],
    queryFn: () => fetchCourseMeeting(meetingId!),
    enabled: Boolean(meetingId),
  });
  const [day, setDay] = useState(1);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [timezone, setTimezone] = useState('UTC');
  const [room, setRoom] = useState('');
  const [reason, setReason] = useState('');
  const [title, setTitle] = useState('Course schedule changed');
  const [body, setBody] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!meeting.data) return;
    setDay(meeting.data.day_of_week);
    setStartTime(meeting.data.start_time.slice(0, 5));
    setEndTime(meeting.data.end_time.slice(0, 5));
    setTimezone(meeting.data.timezone);
    setRoom(meeting.data.room ?? '');
  }, [meeting.data]);

  const submit = async () => {
    if (!reason.trim() || !title.trim() || !body.trim()) {
      Alert.alert('Details required', 'Enter the reason, student title, and message.');
      return;
    }
    let normalizedExpiry: string | undefined;
    if (expiresAt.trim()) {
      const parsed = new Date(expiresAt.trim());
      if (Number.isNaN(parsed.getTime())) {
        Alert.alert('Invalid expiry', 'Use an ISO date such as 2026-09-30T17:00:00Z.');
        return;
      }
      normalizedExpiry = parsed.toISOString();
    }
    setWorking(true);
    try {
      await changeCourseSchedule({
        meetingId: meetingId!,
        dayOfWeek: day,
        startTime,
        endTime,
        timezone,
        room,
        reason,
        title,
        body,
        expiresAt: normalizedExpiry,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['course-meetings'] }),
        queryClient.invalidateQueries({ queryKey: ['academic-announcements'] }),
        queryClient.invalidateQueries({ queryKey: ['notifications'] }),
      ]);
      Alert.alert(
        'Schedule updated',
        'The change was audited and enrolled students were notified.'
      );
      router.back();
    } catch (error) {
      Alert.alert(
        'Could not change schedule',
        error instanceof Error ? error.message : 'Try again.'
      );
    } finally {
      setWorking(false);
    }
  };

  if (meeting.isLoading) return <LoadingScreen />;
  if (!meeting.data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>This course meeting is unavailable.</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>New official time</Text>
        <View style={styles.chips}>
          {DAYS.map((label, index) => (
            <Choice
              key={label}
              label={label}
              selected={day === index}
              onPress={() => setDay(index)}
              colors={colors}
            />
          ))}
        </View>
        <Input label="Starts" value={startTime} onChangeText={setStartTime} placeholder="09:00" />
        <Input label="Ends" value={endTime} onChangeText={setEndTime} placeholder="10:00" />
        <Input label="Timezone" value={timezone} onChangeText={setTimezone} />
        <Input label="Room (blank for none)" value={room} onChangeText={setRoom} />
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.subtitle, { color: colors.text }]}>Audit and notification</Text>
        <Input
          label="Internal reason"
          value={reason}
          onChangeText={setReason}
          placeholder="Why is this schedule changing?"
        />
        <Input label="Student announcement title" value={title} onChangeText={setTitle} />
        <Input
          label="Student message"
          value={body}
          onChangeText={setBody}
          multiline
          style={{ minHeight: 110, textAlignVertical: 'top' }}
        />
        <Input
          label="Announcement expiry (optional)"
          value={expiresAt}
          onChangeText={setExpiresAt}
          placeholder="2026-09-30T17:00:00Z"
        />
      </Card>

      <Button title="Update, audit, and notify" onPress={submit} loading={working} />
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
      <Text style={{ color: selected ? colors.white : colors.text, fontWeight: '700' }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.lg },
  card: { gap: Spacing.md },
  subtitle: { fontSize: FontSize.md, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  choice: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
});
