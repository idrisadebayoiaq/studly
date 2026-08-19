import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useActionMessage } from '@/contexts/ActionMessageContext';
import {
  createExpense,
  fetchMyCategories,
  fetchMyFundingSources,
} from '@/services/finance';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { FontSize, Radius, Spacing } from '@/constants/theme';

function localDate() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

export default function CreateExpenseScreen() {
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const message = useActionMessage();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('NGN');
  const [expenseDate, setExpenseDate] = useState(localDate);
  const [notes, setNotes] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [fundingSourceId, setFundingSourceId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const categories = useQuery({
    queryKey: ['finance-categories', user?.id],
    queryFn: () => fetchMyCategories(user!.id),
    enabled: Boolean(user),
  });
  const fundingSources = useQuery({
    queryKey: ['finance-funding-sources', user?.id],
    queryFn: () => fetchMyFundingSources(user!.id),
    enabled: Boolean(user),
  });

  if (categories.isLoading || fundingSources.isLoading) return <LoadingScreen />;

  const numericAmount = Number(amount);
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(expenseDate);
  const canSubmit =
    title.trim().length > 0 &&
    Number.isFinite(numericAmount) &&
    numericAmount > 0 &&
    dateValid &&
    currency.trim().length === 3;

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    try {
      const expense = await createExpense({
        title,
        amount: numericAmount,
        currency: currency.trim().toUpperCase(),
        expense_date: expenseDate,
        notes,
        category_id: categoryId,
        funding_source_id: fundingSourceId,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['finance-expenses'] }),
        queryClient.invalidateQueries({ queryKey: ['finance-summary'] }),
      ]);
      message.success('Expense saved', 'This expense is marked self reported.');
      router.replace(`/finance/${expense.id}`);
    } catch (error) {
      message.error('Could not save expense', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colors.text }]}>Add an expense</Text>
      <Card style={styles.notice}>
        <Text style={{ color: colors.text, fontWeight: '800' }}>Self-reported expense</Text>
        <Text style={{ color: colors.textSecondary }}>
          The verification label remains visible until supporting evidence is reviewed.
        </Text>
      </Card>

      <Input label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Course textbook" />
      <View style={styles.inline}>
        <Input
          label="Amount"
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
          style={styles.flex}
        />
        <Input
          label="Currency"
          value={currency}
          onChangeText={setCurrency}
          autoCapitalize="characters"
          maxLength={3}
          placeholder="NGN"
          style={styles.currency}
        />
      </View>
      <Input
        label="Expense date"
        value={expenseDate}
        onChangeText={setExpenseDate}
        placeholder="YYYY-MM-DD"
        error={!dateValid ? 'Use YYYY-MM-DD format.' : undefined}
      />

      <View style={styles.field}>
        <Text style={[styles.label, { color: colors.text }]}>Category</Text>
        <View style={styles.options}>
          <Pressable
            onPress={() => setCategoryId(null)}
            style={[
              styles.option,
              {
                backgroundColor: categoryId === null ? colors.primary : colors.surface,
                borderColor: categoryId === null ? colors.primary : colors.border,
              },
            ]}>
            <Text style={{ color: categoryId === null ? colors.white : colors.text }}>None</Text>
          </Pressable>
          {(categories.data ?? []).map((category) => {
            const selected = category.id === categoryId;
            return (
              <Pressable
                key={category.id}
                onPress={() => setCategoryId(category.id)}
                style={[
                  styles.option,
                  {
                    backgroundColor: selected ? colors.primary : colors.surface,
                    borderColor: category.color ?? colors.border,
                  },
                ]}>
                <Text style={{ color: selected ? colors.white : colors.text }}>{category.name}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Card
        style={
          focus === 'funding'
            ? { gap: Spacing.sm, borderColor: colors.primary }
            : styles.field
        }>
        <Text style={[styles.label, { color: colors.text }]}>Funding source</Text>
        <View style={styles.options}>
          <Pressable
            onPress={() => setFundingSourceId(null)}
            style={[
              styles.option,
              {
                backgroundColor: fundingSourceId === null ? colors.primary : colors.surface,
                borderColor: fundingSourceId === null ? colors.primary : colors.border,
              },
            ]}>
            <Text style={{ color: fundingSourceId === null ? colors.white : colors.text }}>None</Text>
          </Pressable>
          {(fundingSources.data ?? []).map((source) => {
            const selected = source.id === fundingSourceId;
            return (
              <Pressable
                key={source.id}
                onPress={() => setFundingSourceId(source.id)}
                style={[
                  styles.option,
                  {
                    backgroundColor: selected ? colors.primary : colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}>
                <Text style={{ color: selected ? colors.white : colors.text }}>{source.name}</Text>
              </Pressable>
            );
          })}
        </View>
        {!fundingSources.data?.length ? (
          <Text style={{ color: colors.textMuted, fontSize: FontSize.sm }}>
            No funding sources are available yet.
          </Text>
        ) : null}
      </Card>

      <Input
        label="Notes"
        value={notes}
        onChangeText={setNotes}
        multiline
        numberOfLines={4}
        placeholder="Optional details"
        style={styles.notes}
      />
      <Button title="Save expense" onPress={submit} loading={saving} disabled={!canSubmit} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, paddingBottom: Spacing.xl * 2, gap: Spacing.md },
  title: { fontSize: FontSize.xxl, fontWeight: '800' },
  notice: { gap: Spacing.xs },
  inline: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
  currency: { width: 96 },
  field: { gap: Spacing.sm },
  label: { fontSize: FontSize.sm, fontWeight: '600' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  option: {
    borderRadius: Radius.full,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  notes: { minHeight: 104, textAlignVertical: 'top' },
});
