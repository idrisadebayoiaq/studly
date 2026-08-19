import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import {
  createExpenseCategory,
  createFundingSource,
  fetchMyCategories,
  fetchMyFundingSources,
} from '@/services/finance';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Spacing } from '@/constants/theme';

export default function FinanceSettingsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const message = useActionMessage();
  const queryClient = useQueryClient();
  const [categoryName, setCategoryName] = useState('');
  const [fundingName, setFundingName] = useState('');
  const [fundingAmount, setFundingAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const categories = useQuery({
    queryKey: ['finance-categories', user?.id],
    queryFn: () => fetchMyCategories(user!.id),
    enabled: Boolean(user),
  });
  const funding = useQuery({
    queryKey: ['finance-funding-sources', user?.id],
    queryFn: () => fetchMyFundingSources(user!.id),
    enabled: Boolean(user),
  });

  if (categories.isLoading || funding.isLoading) return <LoadingScreen />;

  const addCategory = async () => {
    if (!categoryName.trim()) return;
    setSaving(true);
    try {
      await createExpenseCategory({ name: categoryName });
      setCategoryName('');
      await queryClient.invalidateQueries({ queryKey: ['finance-categories'] });
      message.success('Category created');
    } catch (error) {
      message.error('Could not create category', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const addFunding = async () => {
    if (!fundingName.trim()) return;
    setSaving(true);
    try {
      await createFundingSource({
        name: fundingName,
        amount: fundingAmount ? Number(fundingAmount) : null,
      });
      setFundingName('');
      setFundingAmount('');
      await queryClient.invalidateQueries({ queryKey: ['finance-funding-sources'] });
      message.success('Funding source created');
    } catch (error) {
      message.error('Could not create funding source', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.text }]}>Categories</Text>
      {(categories.data ?? []).map((category) => (
        <Card key={category.id}>
          <Text style={{ color: colors.text, fontWeight: '800' }}>{category.name}</Text>
        </Card>
      ))}
      <Input label="New category" value={categoryName} onChangeText={setCategoryName} />
      <Button title="Add category" onPress={addCategory} loading={saving} disabled={!categoryName.trim()} />

      <Text style={[styles.title, { color: colors.text }]}>Funding sources</Text>
      {(funding.data ?? []).map((source) => (
        <Card key={source.id} style={styles.card}>
          <Text style={{ color: colors.text, fontWeight: '800' }}>{source.name}</Text>
          <Text style={{ color: colors.textSecondary }}>
            {source.source_type}{source.amount == null ? '' : ` · ${source.amount.toLocaleString()}`}
          </Text>
        </Card>
      ))}
      <Input label="Funding source" value={fundingName} onChangeText={setFundingName} />
      <Input
        label="Available amount (optional)"
        value={fundingAmount}
        onChangeText={setFundingAmount}
        keyboardType="decimal-pad"
      />
      <Button title="Add funding source" onPress={addFunding} loading={saving} disabled={!fundingName.trim()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.lg, fontWeight: '800' },
  card: { gap: Spacing.xs },
});
