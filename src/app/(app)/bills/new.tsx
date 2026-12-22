import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { frequencyLabel } from '../../../components/labels';
import { Button, Chip, DateField, ErrorBanner, Field, MoneyField, Row, Screen, Segmented, SelectField, Stack, Txt } from '../../../components/ui';
import { ApiError } from '../../../lib/api';
import { isIsoDate, todayIn } from '../../../lib/dates';
import { parseNaira } from '../../../lib/money';
import { useCategories, useIdempotencyKey, useWrite, wsPath } from '../../../lib/queries';
import type { Frequency, ObligationKind } from '../../../lib/types';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

const FREQUENCIES = Object.keys(frequencyLabel) as Frequency[];

export default function NewBill() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const categories = useCategories(workspaceId, 'expense');
  const write = useWrite();
  const idem = useIdempotencyKey();

  const [kind, setKind] = useState<ObligationKind>('bill');
  const [name, setName] = useState('');
  const [payee, setPayee] = useState('');
  const [amount, setAmount] = useState('');
  const [principal, setPrincipal] = useState('');
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [firstDueOn, setFirstDueOn] = useState(today);
  const [endsOn, setEndsOn] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [reminderDays, setReminderDays] = useState(3);
  const [touched, setTouched] = useState(false);

  const options = useMemo(() => (categories.data ?? []).map((x) => ({ value: x.id, label: x.name })), [categories.data]);
  const amountKobo = parseNaira(amount);
  const principalKobo = parseNaira(principal);
  const isDebt = kind === 'debt';
  const errors = {
    name: !name.trim() ? 'Give it a name' : undefined,
    amount: amountKobo === null ? 'Enter the amount due each time' : undefined,
    principal: isDebt && principalKobo === null ? 'Enter the total still owed' : undefined,
    instalment: isDebt && amountKobo !== null && principalKobo !== null && amountKobo > principalKobo ? 'The instalment is more than the debt' : undefined,
    firstDueOn: !isIsoDate(firstDueOn) ? 'Use the format YYYY-MM-DD' : undefined,
    endsOn: endsOn && (!isIsoDate(endsOn) || endsOn < firstDueOn) ? 'Must be on or after the first due date' : undefined,
  };
  const fromApi = (f: string) => (write.error instanceof ApiError ? write.error.field(f) : undefined);

  async function submit() {
    setTouched(true);
    if (Object.values(errors).some(Boolean) || amountKobo === null) return;
    try {
      await write.mutateAsync({
        path: wsPath(workspaceId, '/obligations'),
        idempotencyKey: idem.get(),
        body: {
          kind,
          name: name.trim(),
          payee: payee.trim() || undefined,
          // A debt repaid once is repaid in full.
          amountKobo: isDebt && frequency === 'once' && principalKobo !== null ? principalKobo : amountKobo,
          principalKobo: isDebt ? principalKobo : undefined,
          frequency,
          firstDueOn,
          endsOn: !isDebt && endsOn ? endsOn : undefined,
          categoryId: categoryId || undefined,
          reminderDays,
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
        <Segmented<ObligationKind>
          value={kind}
          onChange={setKind}
          options={[
            { value: 'bill', label: 'Bill' },
            { value: 'subscription', label: 'Subscription' },
            { value: 'debt', label: 'Debt' },
          ]}
        />
        <ErrorBanner error={write.error} />
        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          placeholder={isDebt ? 'e.g. Car loan' : kind === 'subscription' ? 'e.g. Netflix' : 'e.g. Rent, Electricity'}
          error={(touched && errors.name) || fromApi('name')}
        />
        <Field label={isDebt ? 'Lender' : 'Payee'} value={payee} onChangeText={setPayee} placeholder="Optional" />
        {isDebt ? (
          <MoneyField
            label="Total still owed"
            value={principal}
            onChangeText={setPrincipal}
            error={(touched && errors.principal) || fromApi('principalKobo')}
          />
        ) : null}
        {!(isDebt && frequency === 'once') ? (
          <MoneyField
            label={isDebt ? 'Each repayment' : 'Amount'}
            value={amount}
            onChangeText={setAmount}
            hint={kind === 'bill' ? 'For bills that vary, use a typical amount and adjust each one when it comes.' : undefined}
            error={(touched && (errors.amount || errors.instalment)) || fromApi('amountKobo')}
          />
        ) : null}
        <View style={{ gap: 6 }}>
          <Txt variant="label" muted>
            How often
          </Txt>
          <Row wrap>
            {FREQUENCIES.map((f) => (
              <Chip
                key={f}
                label={frequencyLabel[f]}
                selected={frequency === f}
                onPress={() => {
                  setFrequency(f);
                  if (isDebt && f === 'once') setAmount(principal);
                }}
              />
            ))}
          </Row>
        </View>
        <DateField
          label={frequency === 'once' ? 'Due on' : 'First due on'}
          value={firstDueOn}
          onChange={setFirstDueOn}
          today={today}
          quick="future"
          error={(touched && errors.firstDueOn) || fromApi('firstDueOn')}
        />
        {!isDebt && frequency !== 'once' ? (
          <DateField label="Ends on" value={endsOn} onChange={setEndsOn} today={today} quick="future" optional error={(touched && errors.endsOn) || fromApi('endsOn')} />
        ) : null}
        <SelectField
          label="Category"
          value={categoryId}
          options={options}
          onChange={setCategoryId}
          placeholder="Optional"
          allowClear
          hint="Used for the expense when you pay it."
        />
        <View style={{ gap: 6 }}>
          <Txt variant="label" muted>
            Remind me
          </Txt>
          <Row wrap>
            {[0, 1, 3, 7, 14].map((d) => (
              <Chip key={d} label={d === 0 ? 'On the day' : `${d} day${d > 1 ? 's' : ''} before`} selected={reminderDays === d} onPress={() => setReminderDays(d)} />
            ))}
          </Row>
        </View>
        <Txt variant="caption" faint>
          Recording this doesn’t change any balance. Money only moves when you mark a payment as paid.
        </Txt>
      </Stack>
    </Screen>
  );
}
