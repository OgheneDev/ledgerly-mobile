import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Button, Card, DateField, ErrorBanner, Field, MoneyField, Screen, SelectField, Stack, Txt } from '../../../components/ui';
import { ApiError } from '../../../lib/api';
import { isIsoDate, todayIn } from '../../../lib/dates';
import { parseNaira } from '../../../lib/money';
import { useAccounts, useIdempotencyKey, useWrite, wsPath } from '../../../lib/queries';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

/**
 * Money between personal and business. The API records both sides: out of a business it is an owner
 * withdrawal, into a business an owner contribution. Neither is income or spending.
 */
export default function MoveBetweenWorkspaces() {
  const router = useRouter();
  const { workspace, workspaces } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const others = workspaces.filter((w) => w.id !== workspaceId && w.role === 'owner');

  const [toWorkspaceId, setToWorkspaceId] = useState(others[0]?.id ?? '');
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [description, setDescription] = useState('');
  const [touched, setTouched] = useState(false);
  const fromAccounts = useAccounts(workspaceId);
  const toAccounts = useAccounts(toWorkspaceId);
  const write = useWrite();
  const idem = useIdempotencyKey();

  const fromOptions = useMemo(() => (fromAccounts.data?.accounts ?? []).map((a) => ({ value: a.id, label: a.name })), [fromAccounts.data]);
  const toOptions = useMemo(() => (toAccounts.data?.accounts ?? []).map((a) => ({ value: a.id, label: a.name })), [toAccounts.data]);
  const target = workspaces.find((w) => w.id === toWorkspaceId);
  const amountKobo = parseNaira(amount);

  const meaning =
    workspace?.type === 'business' && target?.type !== 'business'
      ? `Recorded as an owner withdrawal from ${workspace.name}.`
      : target?.type === 'business' && workspace?.type !== 'business'
        ? `Recorded as an owner contribution to ${target.name}.`
        : 'Recorded as a transfer between workspaces.';

  const errors = {
    from: !fromAccountId ? 'Choose an account' : undefined,
    to: !toAccountId ? 'Choose an account' : undefined,
    amount: amountKobo === null ? 'Enter an amount' : undefined,
    date: !isIsoDate(date) ? 'Use the format YYYY-MM-DD' : date > today ? "Moves can't be future-dated" : undefined,
  };
  const fromApi = (f: string) => (write.error instanceof ApiError ? write.error.field(f) : undefined);

  async function submit() {
    setTouched(true);
    if (Object.values(errors).some(Boolean) || amountKobo === null) return;
    try {
      await write.mutateAsync({
        path: wsPath(workspaceId, '/transactions/workspace-transfers'),
        idempotencyKey: idem.get(),
        body: {
          fromAccountId,
          toWorkspaceId,
          toAccountId,
          amountKobo,
          occurredOn: date,
          description: description.trim() || undefined,
        },
      });
      idem.reset();
      router.back();
    } catch {
      // shown in the banner
    }
  }

  if (!others.length) {
    return (
      <Screen>
        <Card>
          <Txt muted>You need a second workspace that you own to move money between workspaces. Add a business workspace from More › Workspaces.</Txt>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen footer={<Button title="Record the move" onPress={submit} loading={write.isPending} />}>
      <Stack gap={space.lg}>
        <ErrorBanner error={write.error} />
        <SelectField
          label={`From (${workspace?.name})`}
          value={fromAccountId}
          options={fromOptions}
          onChange={setFromAccountId}
          error={(touched && errors.from) || fromApi('fromAccountId')}
        />
        <SelectField
          label="To workspace"
          value={toWorkspaceId}
          options={others.map((w) => ({ value: w.id, label: w.name, detail: w.type === 'business' ? 'Business' : 'Personal' }))}
          onChange={(v) => {
            setToWorkspaceId(v);
            setToAccountId('');
          }}
        />
        <SelectField
          label={`Into (${target?.name ?? 'workspace'})`}
          value={toAccountId}
          options={toOptions}
          onChange={setToAccountId}
          error={(touched && errors.to) || fromApi('toAccountId')}
        />
        <MoneyField label="Amount" value={amount} onChangeText={setAmount} error={(touched && errors.amount) || fromApi('amountKobo')} />
        <DateField label="Date" value={date} onChange={setDate} today={today} error={(touched && errors.date) || fromApi('occurredOn')} />
        <Field label="Description" value={description} onChangeText={setDescription} placeholder="Transfer between workspaces" maxLength={200} />
        <Card>
          <Txt variant="caption" muted>
            {meaning} It isn’t counted as income or spending in either workspace, and both sides are recorded together.
          </Txt>
        </Card>
      </Stack>
    </Screen>
  );
}
