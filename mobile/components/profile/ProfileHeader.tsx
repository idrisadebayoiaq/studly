import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { Avatar, Banner } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Radius, Spacing } from '@/constants/theme';
import type { Profile } from '@/types/database';

type Props = {
  profile: Profile;
  isOwn: boolean;
  showSettings?: boolean;
  onMessage?: () => void;
  onMore?: () => void;
  messageLoading?: boolean;
  canViewProfile?: boolean;
  showBio?: boolean;
};

export function ProfileHeader({
  profile,
  isOwn,
  showSettings,
  onMessage,
  onMore,
  messageLoading,
  canViewProfile = true,
  showBio = true,
}: Props) {
  const { colors, fontSize: fs } = useTheme();
  const router = useRouter();

  return (
    <View>
      <View style={styles.bannerWrap}>
        <Banner uri={profile.banner_url} height={150} />
        {showSettings ? (
          <Pressable
            onPress={() => router.push('/settings')}
            style={[styles.settingsBtn, { backgroundColor: colors.overlay, borderColor: colors.border }]}>
            <Ionicons name="settings-outline" size={18} color={colors.white} />
          </Pressable>
        ) : null}
        <View style={[styles.avatarWrap, { borderColor: colors.background }]}>
          <Avatar uri={profile.avatar_url} name={profile.display_name} size={92} />
        </View>
      </View>

      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.text, fontSize: fs.xl }]}>
          {profile.display_name ?? 'Student'}
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: fs.sm }}>@{profile.username ?? 'username'}</Text>
        {!canViewProfile ? (
          <Text style={{ color: colors.textMuted, marginTop: Spacing.sm }}>This profile is private.</Text>
        ) : showBio && profile.bio ? (
          <Text style={{ color: colors.text, fontSize: fs.md, marginTop: Spacing.sm, lineHeight: 22 }}>
            {profile.bio}
          </Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        {isOwn ? (
          <Button title="Edit Profile" onPress={() => router.push('/profile/edit')} />
        ) : (
          <>
            <Button
              title="Message"
              variant="outline"
              onPress={onMessage}
              loading={messageLoading}
              style={styles.flexBtn}
              icon={<Ionicons name="chatbubble-outline" size={16} color={colors.primary} />}
            />
            {onMore ? (
              <Pressable onPress={onMore} hitSlop={8}>
                <Ionicons name="ellipsis-horizontal" size={24} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bannerWrap: { position: 'relative', marginBottom: 50 },
  settingsBtn: {
    position: 'absolute',
    right: Spacing.md,
    top: Spacing.md,
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  avatarWrap: {
    position: 'absolute',
    bottom: -46,
    left: Spacing.lg,
    borderWidth: 4,
    borderRadius: Radius.full,
  },
  info: { paddingHorizontal: Spacing.lg, marginTop: Spacing.sm },
  name: { fontWeight: '800' },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  flexBtn: { flex: 1, minWidth: 100 },
});
