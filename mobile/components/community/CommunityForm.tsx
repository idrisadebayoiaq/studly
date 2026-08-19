import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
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
import { createCommunity, updateCommunity } from '@/services/communities';
import { fetchSchools } from '@/services/profiles';
import { pickImage, slugify, uploadMedia } from '@/lib/storage';
import { Avatar, Banner } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SchoolPicker } from '@/components/profile/SchoolPicker';
import { UploadProgress } from '@/components/ui/UploadProgress';
import type { Community } from '@/types/database';
import { useTheme } from '@/contexts/ThemeContext';
import { FontSize, Radius, Spacing } from '@/constants/theme';

type Props = {
  mode: 'create' | 'edit';
  community?: Community;
};

const VISIBILITY_OPTIONS = ['public', 'private'] as const;
const JOIN_OPTIONS = ['open', 'approval', 'school_only'] as const;

export function CommunityForm({ mode, community }: Props) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: schools = [] } = useQuery({
    queryKey: ['schools'],
    queryFn: fetchSchools,
  });

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<(typeof VISIBILITY_OPTIONS)[number]>('public');
  const [joinPolicy, setJoinPolicy] = useState<(typeof JOIN_OPTIONS)[number]>('open');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState<'avatar' | 'banner' | null>(null);
  const [slugEdited, setSlugEdited] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (!community) return;
    setName(community.name);
    setSlug(community.slug);
    setDescription(community.description ?? '');
    setSchoolId(community.school_id);
    setVisibility(
      VISIBILITY_OPTIONS.includes(community.visibility as (typeof VISIBILITY_OPTIONS)[number])
        ? (community.visibility as (typeof VISIBILITY_OPTIONS)[number])
        : 'public'
    );
    setJoinPolicy(
      JOIN_OPTIONS.includes(community.join_policy as (typeof JOIN_OPTIONS)[number])
        ? (community.join_policy as (typeof JOIN_OPTIONS)[number])
        : 'open'
    );
    setAvatarUrl(community.avatar_url);
    setBannerUrl(community.banner_url);
    setSlugEdited(true);
  }, [community]);

  useEffect(() => {
    if (!slugEdited && name) {
      setSlug(slugify(name));
    }
  }, [name, slugEdited]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Not authenticated');
      if (!name.trim()) throw new Error('Community name is required.');
      const payload = {
        name: name.trim(),
        slug: slug.trim() || slugify(name),
        description: description.trim() || null,
        school_id: schoolId,
        visibility,
        join_policy: joinPolicy,
        avatar_url: avatarUrl,
        banner_url: bannerUrl,
      };
      if (mode === 'create') {
        return createCommunity(user.id, payload);
      }
      return updateCommunity(community!.id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['communities'] });
      if (community) queryClient.invalidateQueries({ queryKey: ['community', community.id] });
      Alert.alert('Saved', mode === 'create' ? 'Community created.' : 'Community updated.');
      router.back();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const handlePickImage = async (type: 'avatar' | 'banner') => {
    if (!user) return;
    try {
      setUploading(type);
      setUploadStatus('uploading');
      setUploadProgress(0);
      setUploadError(null);
      const asset = await pickImage(type === 'avatar' ? [1, 1] : [16, 9]);
      if (!asset) {
        setUploadStatus('idle');
        return;
      }
      const uploaded = await uploadMedia({
        uri: asset.uri,
        userId: user.id,
        purpose: 'community',
        mediaType: 'image',
        fileSize: asset.fileSize,
        onProgress: setUploadProgress,
      });
      if (type === 'avatar') setAvatarUrl(uploaded.secure_url);
      else setBannerUrl(uploaded.secure_url);
      setUploadStatus('success');
    } catch (e: unknown) {
      setUploadStatus('error');
      setUploadError(e instanceof Error ? e.message : 'Try again.');
      Alert.alert('Upload failed', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setUploading(null);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.bannerWrap}>
          <Pressable onPress={() => handlePickImage('banner')}>
            <Banner uri={bannerUrl} height={120} />
            <View style={[styles.changeBanner, { backgroundColor: colors.overlay }]}>
              <Ionicons name="camera" size={14} color={colors.white} />
              <Text style={[styles.changeText, { color: colors.white }]}>
                {uploading === 'banner' ? 'Uploading...' : 'Banner'}
              </Text>
            </View>
          </Pressable>
          <Pressable
            style={[styles.avatarBtn, { borderColor: colors.background }]}
            onPress={() => handlePickImage('avatar')}>
            <Avatar uri={avatarUrl} name={name} size={72} />
            <View style={[styles.avatarBadge, { backgroundColor: colors.primary, borderColor: colors.background }]}>
              <Ionicons name="camera" size={12} color={colors.white} />
            </View>
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: Spacing.lg }}>
          <UploadProgress
            progress={uploadProgress}
            status={uploadStatus}
            error={uploadError}
            onRetry={() => handlePickImage(uploading === 'banner' ? 'banner' : 'avatar')}
          />
        </View>

        <View style={styles.form}>
          <Input label="Community name" value={name} onChangeText={setName} placeholder="CS Students" />
          <Input
            label="Slug"
            value={slug}
            onChangeText={(v) => {
              setSlugEdited(true);
              setSlug(v);
            }}
            autoCapitalize="none"
            placeholder="cs-students"
            hint="Used in community URL"
          />
          <Input
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="What is this community about?"
            multiline
            numberOfLines={3}
            style={styles.bioInput}
          />
          <SchoolPicker
            schools={schools}
            selectedId={schoolId}
            onSelect={(id) => setSchoolId(id)}
            label="School (optional — leave empty for cross-school)"
          />

          <Text style={{ fontSize: FontSize.sm, fontWeight: '600', color: colors.text }}>Visibility</Text>
          <View style={styles.chips}>
            {VISIBILITY_OPTIONS.map((opt) => (
              <Pressable
                key={opt}
                style={[
                  styles.chip,
                  {
                    backgroundColor: visibility === opt ? colors.primaryMuted : colors.surfaceSecondary,
                    borderColor: visibility === opt ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setVisibility(opt)}>
                <Text
                  style={{
                    fontSize: FontSize.sm,
                    fontWeight: visibility === opt ? '700' : '500',
                    color: visibility === opt ? colors.primary : colors.textSecondary,
                    textTransform: 'capitalize',
                  }}>
                  {opt}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={{ fontSize: FontSize.sm, fontWeight: '600', color: colors.text }}>Join policy</Text>
          <View style={styles.chips}>
            {JOIN_OPTIONS.map((opt) => (
              <Pressable
                key={opt}
                style={[
                  styles.chip,
                  {
                    backgroundColor: joinPolicy === opt ? colors.primaryMuted : colors.surfaceSecondary,
                    borderColor: joinPolicy === opt ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setJoinPolicy(opt)}>
                <Text
                  style={{
                    fontSize: FontSize.sm,
                    fontWeight: joinPolicy === opt ? '700' : '500',
                    color: joinPolicy === opt ? colors.primary : colors.textSecondary,
                    textTransform: 'capitalize',
                  }}>
                  {opt.replace('_', ' ')}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Button
          title={mode === 'create' ? 'Create Community' : 'Save Changes'}
          onPress={() => saveMutation.mutate()}
          loading={saveMutation.isPending || uploading !== null}
          style={styles.saveBtn}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: Spacing.xl },
  bannerWrap: { position: 'relative', marginBottom: 48 },
  changeBanner: {
    position: 'absolute',
    bottom: Spacing.sm,
    right: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  changeText: { fontSize: FontSize.xs, fontWeight: '600' },
  avatarBtn: {
    position: 'absolute',
    bottom: -36,
    left: Spacing.lg,
    borderWidth: 3,
    borderRadius: Radius.full,
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  form: { paddingHorizontal: Spacing.lg, gap: Spacing.md, marginTop: Spacing.md },
  bioInput: { minHeight: 80, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  saveBtn: { marginHorizontal: Spacing.lg, marginTop: Spacing.lg },
});
