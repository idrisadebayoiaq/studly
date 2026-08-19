import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { Spacing } from '@/constants/theme';

type Props = {
  progress: number; // 0..1
  status: 'idle' | 'uploading' | 'success' | 'error';
  error?: string | null;
  onRetry?: () => void;
};

export function UploadProgress({ progress, status, error, onRetry }: Props) {
  const { colors, fontSize: fs } = useTheme();
  if (status === 'idle') return null;

  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));

  return (
    <View style={[styles.box, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }]}>
      {status === 'uploading' ? (
        <>
          <View style={styles.row}>
            <ActivityIndicator color={colors.primary} />
            <Text style={{ color: colors.text, fontSize: fs.sm, fontWeight: '600' }}>Uploading… {pct}%</Text>
          </View>
          <View style={[styles.track, { backgroundColor: colors.border }]}>
            <View style={[styles.fill, { width: `${pct}%`, backgroundColor: colors.primary }]} />
          </View>
        </>
      ) : null}
      {status === 'success' ? (
        <Text style={{ color: colors.success, fontSize: fs.sm, fontWeight: '700' }}>Upload complete ✓</Text>
      ) : null}
      {status === 'error' ? (
        <View style={styles.row}>
          <Text style={{ color: colors.error, fontSize: fs.sm, flex: 1 }}>{error || 'Upload failed'}</Text>
          {onRetry ? (
            <Text onPress={onRetry} style={{ color: colors.primary, fontWeight: '700', fontSize: fs.sm }}>
              Retry
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 12, padding: Spacing.md, gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  track: { height: 8, borderRadius: 999, overflow: 'hidden' },
  fill: { height: '100%' },
});
