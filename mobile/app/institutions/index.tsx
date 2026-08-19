import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { fetchMyInstitutionRequests, searchInstitutions } from '@/services/hierarchy';
import { FontSize, Radius, Spacing } from '@/constants/theme';

export default function InstitutionsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const institutions = useQuery({
    queryKey: ['institutions', search.trim()],
    queryFn: () => searchInstitutions(search),
  });
  const requests = useQuery({
    queryKey: ['my-institution-requests', user?.id],
    queryFn: () => fetchMyInstitutionRequests(user!.id),
    enabled: Boolean(user),
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>Find your institution</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Only verified institutions are available for academic affiliation.
      </Text>
      <Input
        label="Search"
        value={search}
        onChangeText={setSearch}
        placeholder="Institution name"
      />

      {institutions.data?.map((institution) => (
        <Card key={institution.id} style={styles.row}>
          <View style={[styles.icon, { backgroundColor: colors.surfaceSecondary }]}>
            <Ionicons name="school" size={22} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.name, { color: colors.text }]}>{institution.name}</Text>
            <Text style={{ color: colors.textSecondary }}>
              {[institution.city, institution.country_code].filter(Boolean).join(', ')}
            </Text>
          </View>
          <Ionicons name="checkmark-circle" size={22} color={colors.success} />
        </Card>
      ))}

      {!institutions.isLoading && !institutions.data?.length ? (
        <Card style={styles.empty}>
          <Ionicons name="search-outline" size={30} color={colors.textMuted} />
          <Text style={[styles.name, { color: colors.text }]}>No verified institution found</Text>
          <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>
            Submit a request and Studly will review it before it can be used.
          </Text>
        </Card>
      ) : null}

      <Pressable
        onPress={() => router.push('/institutions/request')}
        style={[styles.requestButton, { backgroundColor: colors.primary }]}>
        <Ionicons name="add-circle-outline" size={20} color={colors.white} />
        <Text style={{ color: colors.white, fontWeight: '800' }}>Request missing institution</Text>
      </Pressable>

      {requests.data?.length ? (
        <>
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Your requests</Text>
          {requests.data.map((request) => (
            <Card key={request.id} style={styles.row}>
              <View style={styles.flex}>
                <Text style={[styles.name, { color: colors.text }]}>{request.proposed_name}</Text>
                <Text style={{ color: colors.textSecondary }}>
                  {request.country_code}
                  {request.review_notes ? ` · ${request.review_notes}` : ''}
                </Text>
              </View>
              <Text
                style={{
                  color:
                    request.status === 'approved'
                      ? colors.success
                      : request.status === 'rejected'
                        ? colors.error
                        : colors.warning,
                  fontWeight: '700',
                  textTransform: 'capitalize',
                }}>
                {request.status}
              </Text>
            </Card>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xxl, fontWeight: '800' },
  subtitle: { fontSize: FontSize.md, lineHeight: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  icon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  name: { fontWeight: '700', fontSize: FontSize.md },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.lg },
  requestButton: {
    minHeight: 48,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  sectionTitle: {
    fontSize: FontSize.xs,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});
