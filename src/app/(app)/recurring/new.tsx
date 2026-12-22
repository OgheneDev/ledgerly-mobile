import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { frequencyLabel } from '../../../components/labels';
import { Button, Chip, DateField, ErrorBanner, Field, MoneyField, Row, Screen, Segmented, SelectField, Stack, ToggleRow, Txt } from '../../../components/ui';
import { ApiError } from '../../../lib/api';
import { isIsoDate, todayIn } from '../../../lib/dates';
import { parseNaira } from '../../../lib/money';
import { useAccounts, useCategories, useIdempotencyKey, useWrite, wsPath } from '../../../lib/queries';
import type { RecurringFrequency } from '../../../lib/types';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

type Kind = 'expense' | 'income' | 'transfer';
const FREQUENCIES: RecurringFrequency[] = ['weekly', 'monthly', 'quarterly', 'yearly'];

export default function NewRecurringRule() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const accounts = useAccounts(workspaceId);
  const write = useWrite();
  const idem = useIdempotencyKey();

  const [kind, setKind] = useState<Kind>('expense');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [startOn, setStartOn] = useState(today);
  const [endsOn, setEndsOn] = useState('');
  const [autoPost, setAutoPost] = useState(false);
  const [touched, setTouched] = useState(false);
  const categories = useCategories(workspaceId, kind === 'income' ? 'income' : 'expense');

  const accountOptions = useMemo(() => (accounts.data?.accounts ?? []).map((a) => ({ value: a.id, label: a.name })), [accounts.data]);
  const categoryOptions = useMemo(() => (categories.data ?? []).map((x) => ({ value: x.id, label: x.name })), [categories.data]);
  const amountKobo = parseNaira(amount);
  const errors = {
    description: !description.trim() ? 'Describe it, e.g. Rent' : undefined,
    amount: amountKobo === null ? 'Enter the amount each time' : undefined,
    account: !accountId ? 'Choose an account' : undefined,
    toAccount: kind === 'transfer' && (!toAccountId || toAccountId === accountId) ? 'Choose a different account' : undefined,
    startOn: !isIsoDate(startOn) ? 'Use the format YYYY-MM-DD' : startOn < today ? 'Start today or later' : undefined,
    endsOn: endsOn && (!isIsoDate(endsOn) || endsOn < startOn) ? 'The end date is before the start date' : undefined,
  };
  const fromApi = (f: string) => (write.error instanceof ApiError ? write.error.field(f) : undefined);

  async function submit() {
    setTouched(true);
    if (Object.values(errors).some(Boolean) || amountKobo === null) return;
    try {
      await write.mutateAsync({
        path: wsPath(workspaceId, '/recurring-rules'),
        idempotencyKey: idem.get(),
        body: {
          kind,
          accountId,
          toAccountId: kind === 'transfer' ? toAccountId : undefined,
          categoryId: kind !== 'transfer' && categoryId ? categoryId : undefined,
          amountKobo,
          description: description.trim(),
          frequency,
          startOn,
          endsOn: endsOn || undefined,
          autoPost,
        },
      });
      idem.reset();
      router.back();
    } catch {
      // shown in the banner
    }
  }

  return (
    <Screen footer={<Button title="Save" onPress={submit} loading={write.isPending} />}>
      <Stack gap={space.lg}>
        <Segmented<Kind>
          value={kind}
          onChange={(k) => {
            setKind(k);
            setCategoryId('');
          }}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
            { value: 'transfer', label: 'Transfer' },
          ]}
        />
        <ErrorBanner error={write.error} />
        <Field
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder={kind === 'income' ? 'e.g. Salary' : kind === 'transfer' ? 'e.g. Monthly savings' : 'e.g. Rent'}
          error={(touched && errors.description) || fromApi('description')}
        />
        <MoneyField label="Amount" value={amount} onChangeText={setAmount} error={(touched && errors.amount) || fromApi('amountKobo')} />
        <SelectField
          label={kind === 'transfer' ? 'From account' : kind === 'income' ? 'Paid into' : 'Paid from'}
          value={accountId}
          options={accountOptions}
          onChange={setAccountId}
          error={touched ? errors.account : undefined}
        />
        {kind === 'transfer' ? (
          <SelectField
            label="To account"
            value={toAccountId}
            options={accountOptions.filter((a) => a.value !== accountId)}
            onChange={setToAccountId}
            error={(touched && errors.toAccount) || fromApi('toAccountId')}
          />
        ) : (
          <SelectField label="Category" value={categoryId} options={categoryOptions} onChange={setCategoryId} placeholder="Uncategorized" allowClear />
        )}
        <View style={{ gap: 6 }}>
          <Txt variant="label" muted>
            How often
          </Txt>
          <Row wrap>
            {FREQUENCIES.map((f) => (
              <Chip key={f} label={frequencyLabel[f]} selected={frequency === f} onPress={() => setFrequency(f)} />
            ))}
          </Row>
        </View>
        <DateField label="First one on" value={startOn} onChange={setStartOn} today={today} quick="future" error={(touched && errors.startOn) || fromApi('startOn')} />
        <DateField label="Last one by" value={endsOn} onChange={setEndsOn} today={today} quick="future" optional error={(touched && errors.endsOn) || fromApi('endsOn')} />
        <ToggleRow
          label="Record automatically"
          detail={
            autoPost
              ? 'Each one is posted on its date and changes your balance straight away.'
              : 'Each one arrives as pending. Post it from Activity once the money has actually moved.'
          }
          value={autoPost}
          onChange={setAutoPost}
        />
      </Stack>
    </Screen>
  );
}
