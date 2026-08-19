import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { uploadMedia } from '@/services/storage';
import {
  createTimetableOcrJob,
  processTimetableOcrJob,
} from '@/services/timetable';
import { withAppLockSuppressed } from '@/lib/app-lock-gate';
import { FontSize, Spacing } from '@/constants/theme';

export default function ScanTimetableScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const { colors, fontSize: fs } = useTheme();
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [semesterStart, setSemesterStart] = useState('');
  const [semesterEnd, setSemesterEnd] = useState('');
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState('');

  const acceptAsset = (candidate: ImagePicker.ImagePickerAsset) => {
    const width = candidate.width ?? 0;
    const height = candidate.height ?? 0;
    const fileSize = candidate.fileSize ?? 0;
    const mimeType = candidate.mimeType?.toLowerCase();
    if (mimeType && !['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(mimeType)) {
      Alert.alert('Unsupported image', 'Use a JPEG, PNG, or WebP timetable image.');
      return false;
    }
    if ((width > 0 && width < 900) || (height > 0 && height < 600)) {
      Alert.alert(
        'Image too small',
        'Retake the timetable closer and in good lighting. OCR needs readable text.'
      );
      return false;
    }
    if (fileSize > 10 * 1024 * 1024) {
      Alert.alert('Image too large', 'Choose an image smaller than 10 MB.');
      return false;
    }
    if (fileSize > 0 && fileSize < 25_000) {
      Alert.alert('Image quality too low', 'Choose a clearer, less compressed photo.');
      return false;
    }
    return true;
  };

  const pick = async (camera: boolean) => {
    const permission = camera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow camera or photo access to scan your timetable.');
      return;
    }

    await withAppLockSuppressed(async () => {
      const result = camera
        ? await ImagePicker.launchCameraAsync({
            quality: 0.9,
          })
        : await ImagePicker.launchImageLibraryAsync({
            quality: 0.9,
          });
      if (!result.canceled && result.assets[0] && acceptAsset(result.assets[0])) {
        setAsset(result.assets[0]);
      }
    });
  };

  const extract = async () => {
    if (!user || !asset) {
      Alert.alert('Photo required', 'Take or choose a timetable photo first.');
      return;
    }
    if (!semesterStart || !semesterEnd || semesterEnd <= semesterStart) {
      Alert.alert('Check semester dates', 'Enter valid start and end dates.');
      return;
    }

    setProcessing(true);
    try {
      setStatus('Uploading privately…');
      const media = await uploadMedia({
        uri: asset.uri,
        userId: user.id,
        purpose: 'academic',
        mediaType: 'image',
        mimeType: asset.mimeType ?? 'image/jpeg',
        fileName: asset.fileName ?? `timetable-${Date.now()}.jpg`,
        fileSize: asset.fileSize,
      });
      setStatus('Reading timetable text…');
      const job = await createTimetableOcrJob(user.id, media.id);
      const completed = await processTimetableOcrJob(job.id);
      if (completed.status !== 'review_ready' || !completed.extracted_entries.length) {
        throw new Error(completed.error_message || 'No timetable rows were extracted.');
      }

      router.push({
        pathname: '/timetable/review',
        params: {
          source: 'scan',
          semesterStart,
          semesterEnd,
          jobId: completed.id,
          entries: JSON.stringify(completed.extracted_entries),
        },
      });
    } catch (error) {
      Alert.alert(
        'Could not scan timetable',
        error instanceof Error ? error.message : 'Try a clearer image.'
      );
    } finally {
      setProcessing(false);
      setStatus('');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text }]}>Scan timetable</Text>
      <Text style={[styles.hint, { color: colors.textSecondary, fontSize: fs.sm }]}>
        OCR creates a draft only. Review every class and confidence warning before anything is saved.
      </Text>
      <Button title="Take photo" onPress={() => pick(true)} disabled={processing} />
      <Button
        title="Choose from gallery"
        variant="secondary"
        onPress={() => pick(false)}
        disabled={processing}
      />
      {asset ? <Image source={{ uri: asset.uri }} style={styles.preview} contentFit="contain" /> : null}
      <Input
        label="Semester start"
        value={semesterStart}
        onChangeText={setSemesterStart}
        placeholder="2026-09-15"
      />
      <Input
        label="Semester end"
        value={semesterEnd}
        onChangeText={setSemesterEnd}
        placeholder="2026-12-20"
      />
      {status ? (
        <Card>
          <Text style={{ color: colors.text, fontWeight: '700', textAlign: 'center' }}>{status}</Text>
        </Card>
      ) : null}
      <Button title="Extract classes" onPress={extract} loading={processing} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xl },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  hint: { lineHeight: 22 },
  preview: { width: '100%', height: 220, borderRadius: 12 },
});
