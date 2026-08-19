import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { Radius } from '@/constants/theme';

type AvatarProps = {
  uri?: string | null;
  name?: string | null;
  size?: number;
};

export function Avatar({ uri, name, size = 48 }: AvatarProps) {
  const { colors } = useTheme();
  const initials = (name ?? '?').charAt(0).toUpperCase();

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[styles.image, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surfaceSecondary }]}
        contentFit="cover"
        cachePolicy="memory-disk"
        recyclingKey={uri}
        transition={200}
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primary },
      ]}>
      <Text style={[styles.initials, { fontSize: size * 0.4, color: colors.onPrimary }]}>{initials}</Text>
    </View>
  );
}

type BannerProps = {
  uri?: string | null;
  height?: number;
};

export function Banner({ uri, height = 140 }: BannerProps) {
  const { colors } = useTheme();

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[styles.banner, { height, backgroundColor: colors.surfaceSecondary }]}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={200}
      />
    );
  }

  return (
    <View
      style={[
        styles.bannerFallback,
        { height, backgroundColor: colors.surfaceSecondary },
      ]}>
      <Ionicons name="image-outline" size={32} color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  image: {},
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontWeight: '700' },
  banner: { width: '100%' },
  bannerFallback: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.lg,
  },
});
