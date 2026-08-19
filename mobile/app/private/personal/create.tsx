import { useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { savePersonalInfo } from '@/services/private';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Spacing } from '@/constants/theme';

export default function CreatePersonalInfoScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('Personal Information');
  const [fields, setFields] = useState({
    full_name: '',
    date_of_birth: '',
    phone: '',
    email: '',
    address: '',
    id_number: '',
    notes: '',
  });

  const setField = (key: keyof typeof fields, value: string) => setFields((f) => ({ ...f, [key]: value }));

  const mutation = useMutation({
    mutationFn: () => savePersonalInfo(user!.id, title, fields),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['private-items'] });
      router.back();
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Input label="Label" value={title} onChangeText={setTitle} />
      <Input label="Full name" value={fields.full_name} onChangeText={(v) => setField('full_name', v)} />
      <Input label="Date of birth" value={fields.date_of_birth} onChangeText={(v) => setField('date_of_birth', v)} placeholder="YYYY-MM-DD" />
      <Input label="Phone" value={fields.phone} onChangeText={(v) => setField('phone', v)} keyboardType="phone-pad" />
      <Input label="Email" value={fields.email} onChangeText={(v) => setField('email', v)} keyboardType="email-address" autoCapitalize="none" />
      <Input label="Address" value={fields.address} onChangeText={(v) => setField('address', v)} multiline />
      <Input label="ID number" value={fields.id_number} onChangeText={(v) => setField('id_number', v)} />
      <Input label="Notes" value={fields.notes} onChangeText={(v) => setField('notes', v)} multiline />
      <Button title="Save Securely" onPress={() => mutation.mutate()} loading={mutation.isPending} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({ content: { padding: Spacing.lg, gap: Spacing.md } });
