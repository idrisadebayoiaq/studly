import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { fetchProfile, fetchSchools, isUsernameAvailable, updateProfile } from '@/services/profiles';
import { pickImage, uploadMedia } from '@/lib/storage';
import { purgeMediaAsset, purgeMediaUrl } from '@/services/storage';
import { Avatar, Banner } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SchoolPicker } from '@/components/profile/SchoolPicker';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { UploadProgress } from '@/components/ui/UploadProgress';
import { KeyboardScreen } from '@/components/ui/KeyboardScreen';
import { useTheme } from '@/contexts/ThemeContext';
import { useConfirmDialog } from '@/contexts/ConfirmDialogContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import { FontSize, Radius, Spacing } from '@/constants/theme';

export default function EditProfileScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { confirm } = useConfirmDialog();
  const { success, error: showError } = useActionMessage();

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: () => fetchProfile(user!.id),
    enabled: !!user,
  });

  const { data: schools = [] } = useQuery({
    queryKey: ['schools'],
    queryFn: fetchSchools,
  });

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [department, setDepartment] = useState('');
  const [courseLevel, setCourseLevel] = useState('');
  const [website, setWebsite] = useState('');
  const [phone, setPhone] = useState('');
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [extraSchools, setExtraSchools] = useState<import('@/types/database').School[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [avatarMediaId, setAvatarMediaId] = useState<string | null>(null);
  const [bannerMediaId, setBannerMediaId] = useState<string | null>(null);
  const [uploading, setUploading] = useState<'avatar' | 'banner' | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name ?? '');
    setUsername(profile.username ?? '');
    setBio(profile.bio ?? '');
    setLocation(profile.location ?? '');
    setDepartment(profile.department ?? '');
    setCourseLevel(profile.course_level ?? '');
    setWebsite(profile.website ?? '');
    setPhone(profile.phone ?? '');
    setSchoolId(profile.school_id);
    setAvatarUrl(profile.avatar_url);
    setBannerUrl(profile.banner_url);
    setAvatarMediaId((profile as { avatar_media_id?: string | null }).avatar_media_id ?? null);
    setBannerMediaId((profile as { banner_media_id?: string | null }).banner_media_id ?? null);
  }, [profile]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Not authenticated');
      const cleanUsername = username.trim().toLowerCase();
      if (cleanUsername && cleanUsername !== profile?.username) {
        const available = await isUsernameAvailable(cleanUsername, user.id);
        if (!available) throw new Error('Username is already taken.');
      }
      return updateProfile(user.id, {
        display_name: displayName.trim(),
        username: cleanUsername || null,
        bio: bio.trim() || null,
        location: location.trim() || null,
        department: department.trim() || null,
        course_level: courseLevel.trim() || null,
        website: website.trim() || null,
        school_id: schoolId,
        avatar_url: avatarUrl,
        banner_url: bannerUrl,
        phone: phone.trim() || null,
        avatar_media_id: avatarMediaId,
        banner_media_id: bannerMediaId,
      }).then(async (updated) => {
        const { syncOwnContactHashes } = await import('@/lib/contact-suggestions');
        await syncOwnContactHashes(user.id, user.email, phone.trim() || null);
        return updated;
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile', user?.id] });
      Alert.alert('Saved', 'Profile updated successfully.');
      router.back();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const replaceProfileMedia = async (
    kind: 'avatar' | 'banner',
    purpose: 'profile' | 'banner',
    aspect: [number, number]
  ) => {
    if (!user) return;
    try {
      setUploading(kind);
      setUploadStatus('uploading');
      setUploadProgress(0);
      setUploadError(null);
      const picked = await pickImage(aspect);
      if (!picked) {
        setUploadStatus('idle');
        return;
      }

      const oldId = kind === 'avatar' ? avatarMediaId : bannerMediaId;
      const oldUrl = kind === 'avatar' ? avatarUrl : bannerUrl;
      const uploaded = await uploadMedia({
        uri: picked.uri,
        userId: user.id,
        purpose,
        mediaType: 'image',
        fileSize: picked.fileSize,
        onProgress: setUploadProgress,
      });

      // Persist URL + media id only after successful upload
      if (kind === 'avatar') {
        setAvatarUrl(uploaded.secure_url);
        setAvatarMediaId(uploaded.id);
      } else {
        setBannerUrl(uploaded.secure_url);
        setBannerMediaId(uploaded.id);
      }

      await updateProfile(user.id, {
        ...(kind === 'avatar'
          ? { avatar_url: uploaded.secure_url, avatar_media_id: uploaded.id }
          : { banner_url: uploaded.secure_url, banner_media_id: uploaded.id }),
      });

      // Delete previous Cloudinary asset only after new one is saved
      if (oldId && oldId !== uploaded.id) {
        try {
          await purgeMediaAsset(oldId);
        } catch {
          // non-fatal — orphan cleanup can reclaim
        }
      } else if (!oldId && oldUrl && oldUrl !== uploaded.secure_url) {
        try {
          await purgeMediaUrl(oldUrl);
        } catch {
          // Legacy URLs are reclaimed when their provider can be identified.
        }
      }

      setUploadStatus('success');
    } catch (e: unknown) {
      setUploadStatus('error');
      setUploadError(e instanceof Error ? e.message : 'Try again.');
      Alert.alert('Upload failed', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setUploading(null);
    }
  };

  const handlePickAvatar = () => replaceProfileMedia('avatar', 'profile', [1, 1]);
  const handlePickBanner = () => replaceProfileMedia('banner', 'banner', [16, 9]);

  const removeProfileMedia = (kind: 'avatar' | 'banner') => {
    const mediaId = kind === 'avatar' ? avatarMediaId : bannerMediaId;
    confirm({
      title: `Remove ${kind}?`,
      message: `The ${kind} image will also be permanently deleted from storage.`,
      icon: 'trash-outline',
      confirmLabel: 'Remove',
      destructive: true,
      onConfirm: async () => {
        if (!user) return;
        try {
          await updateProfile(user.id, {
            ...(kind === 'avatar'
              ? { avatar_url: null, avatar_media_id: null }
              : { banner_url: null, banner_media_id: null }),
          });
          if (kind === 'avatar') {
            setAvatarUrl(null);
            setAvatarMediaId(null);
          } else {
            setBannerUrl(null);
            setBannerMediaId(null);
          }
          if (mediaId) {
            await purgeMediaAsset(mediaId);
          } else {
            const oldUrl = kind === 'avatar' ? avatarUrl : bannerUrl;
            if (oldUrl) await purgeMediaUrl(oldUrl);
          }
          queryClient.invalidateQueries({ queryKey: ['profile', user.id] });
          success(`${kind === 'avatar' ? 'Avatar' : 'Banner'} removed`);
        } catch (removeError) {
          showError('Remove failed', (removeError as Error).message);
        }
      },
    });
  };

  if (isLoading) return <LoadingScreen />;

  return (
    <KeyboardScreen style={[styles.flex, { backgroundColor: colors.background }]} includeHeader>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.bannerWrap}>
          <Pressable onPress={handlePickBanner}>
            <Banner uri={bannerUrl} height={140} />
            <View style={[styles.changeBanner, { backgroundColor: colors.overlay }]}>
              <Ionicons name="camera" size={16} color={colors.white} />
              <Text style={[styles.changeText, { color: colors.white }]}>
                {uploading === 'banner' ? 'Uploading...' : 'Change banner'}
              </Text>
            </View>
          </Pressable>
          {bannerUrl ? (
            <Pressable
              accessibilityLabel="Remove banner"
              style={[styles.removeBanner, { backgroundColor: colors.error }]}
              onPress={() => removeProfileMedia('banner')}>
              <Ionicons name="trash-outline" size={17} color={colors.white} />
            </Pressable>
          ) : null}
          <Pressable style={[styles.avatarBtn, { borderColor: colors.background }]} onPress={handlePickAvatar}>
            <Avatar uri={avatarUrl} name={displayName} size={88} />
            <View style={[styles.avatarBadge, { backgroundColor: colors.primary, borderColor: colors.background }]}>
              <Ionicons name="camera" size={14} color={colors.white} />
            </View>
          </Pressable>
          {avatarUrl ? (
            <Pressable
              accessibilityLabel="Remove avatar"
              style={[styles.removeAvatar, { backgroundColor: colors.error, borderColor: colors.background }]}
              onPress={() => removeProfileMedia('avatar')}>
              <Ionicons name="trash-outline" size={14} color={colors.white} />
            </Pressable>
          ) : null}
        </View>

        <View style={{ paddingHorizontal: Spacing.lg }}>
          <UploadProgress
            progress={uploadProgress}
            status={uploadStatus}
            error={uploadError}
            onRetry={uploading === 'banner' ? handlePickBanner : handlePickAvatar}
          />
        </View>

        <View style={styles.form}>
          <Input label="Display name" value={displayName} onChangeText={setDisplayName} placeholder="Alex Johnson" />
          <Input
            label="Username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            placeholder="alex_j"
            hint="Lowercase, no spaces"
          />
          <Input
            label="Bio"
            value={bio}
            onChangeText={setBio}
            placeholder="Tell others about yourself..."
            multiline
            numberOfLines={3}
            style={styles.bioInput}
          />
          <Input label="Location" value={location} onChangeText={setLocation} placeholder="Lagos, Nigeria" />
          <Input
            label="Phone (optional)"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+234..."
            hint="Helps friends find you from their contacts. Stored hashed for matching."
          />
          <SchoolPicker
            schools={schools}
            extras={extraSchools}
            selectedId={schoolId}
            onSelect={(id, school) => {
              setSchoolId(id);
              if (school) {
                setExtraSchools((prev) => (prev.some((s) => s.id === school.id) ? prev : [...prev, school]));
              }
            }}
          />
          <Input label="Department" value={department} onChangeText={setDepartment} placeholder="Computer Science" />
          <Input label="Level / Year" value={courseLevel} onChangeText={setCourseLevel} placeholder="300 Level" />
          <Input
            label="Website"
            value={website}
            onChangeText={setWebsite}
            autoCapitalize="none"
            placeholder="https://..."
          />
        </View>

        <Button
          title="Save Changes"
          onPress={() => saveMutation.mutate()}
          loading={saveMutation.isPending || uploading !== null}
          style={styles.saveBtn}
        />
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingBottom: Spacing.xl,
  },
  bannerWrap: { position: 'relative', marginBottom: 56 },
  changeBanner: {
    position: 'absolute',
    bottom: Spacing.sm,
    right: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  changeText: { fontSize: FontSize.xs, fontWeight: '600' },
  avatarBtn: {
    position: 'absolute',
    bottom: -44,
    left: Spacing.lg,
    borderWidth: 4,
    borderRadius: Radius.full,
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  removeBanner: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeAvatar: {
    position: 'absolute',
    bottom: -38,
    left: 94,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: { paddingHorizontal: Spacing.lg, gap: Spacing.md, marginTop: Spacing.md },
  bioInput: { minHeight: 80, textAlignVertical: 'top' },
  saveBtn: { marginHorizontal: Spacing.lg, marginTop: Spacing.lg },
});
