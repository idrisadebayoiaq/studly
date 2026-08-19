import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/contexts/ThemeContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { submitInstitutionRequest } from '@/services/hierarchy';
import { FontSize, Spacing } from '@/constants/theme';

export default function InstitutionRequestScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [city, setCity] = useState('');
  const [domain, setDomain] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (name.trim().length < 2 || countryCode.trim().length !== 2) {
      Alert.alert('Check the details', 'Enter an institution name and two-letter country code.');
      return;
    }
    setLoading(true);
    try {
      await submitInstitutionRequest({ name, countryCode, city, domain });
      await queryClient.invalidateQueries({ queryKey: ['my-institution-requests'] });
      Alert.alert('Request received', 'Studly will review duplicates and verification details.');
      router.back();
    } catch (error) {
      Alert.alert('Could not submit request', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>Request institution review</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Requests are checked for duplicates before an institution becomes available.
      </Text>
      <Card style={styles.card}>
        <Input label="Official institution name" value={name} onChangeText={setName} />
        <Input
          label="Country code"
          value={countryCode}
          onChangeText={(value) => setCountryCode(value.slice(0, 2).toUpperCase())}
          placeholder="NG"
          autoCapitalize="characters"
        />
        <Input label="City (optional)" value={city} onChangeText={setCity} />
        <Input
          label="Official domain (optional)"
          value={domain}
          onChangeText={setDomain}
          placeholder="university.edu"
          autoCapitalize="none"
        />
        <Button title="Submit request" onPress={submit} loading={loading} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xl, fontWeight: '800' },
  subtitle: { fontSize: FontSize.md, lineHeight: 22 },
  card: { gap: Spacing.md },
});
