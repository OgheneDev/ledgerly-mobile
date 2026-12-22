import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Button, DateField, ErrorBanner, Field, MoneyField, Row, Screen, SelectField, Stack, Txt } from '../../../components/ui';
import { api, ApiError } from '../../../lib/api';
import { isIsoDate, todayIn } from '../../../lib/dates';
import { parseNaira } from '../../../lib/money';
import { useIdempotencyKey, useIncomeSources, useWrite, wsPath } from '../../../lib/queries';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function NewExpectedPayment() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const sources = useIncomeSources(workspaceId);
  const write = useWrite();
  const idem = useIdempotencyKey();

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [dueOn, setDueOn] = useState(today);
  const [sourceId, setSourceId] = useState('');
  const [newSource, setNewSource] = useState('');
  const [addingSource, setAddingSource] = useState(false);
  const [sourceError, setSourceError] = useState<unknown>(null);
  const [touched, setTouched] = useState(false);

  const options = useMemo(
    () => (sources.data ?? []).filter((s) => !s.archivedAt).map((s) => ({ value: s.id, label: s.name })),
    [sources.data],
  );
  const amountKobo = parseNaira(amount);
  const errors = {
    description: !description.trim() ? 'Describe the payment' : undefined,
    amount: amountKobo === null ? 'Enter the amount you expect' : undefined,
    dueOn: !isIsoDate(dueOn) ? 'Use the format YYYY-MM-DD' : undefined,
  };
  const fromApi = (f: string) => (write.error instanceof ApiError ? write.error.field(f) : undefined);

  async function createSource() {
    setSourceError(null);
    if (!newSource.trim()) return;
    try {
      const created = await api<{ id: string }>(wsPath(workspaceId, '/income-sources'), { method: 'POST', body: { name: newSource.trim() } });
      await sources.refetch();
      setSourceId(created.id);
      setNewSource('');
      setAddingSource(false);
    } catch (e) {
      setSourceError(e);
    }
  }

  async function submit() {
    setTouched(true);
    if (Object.values(errors).some(Boolean) || amountKobo === null) return;
    try {
      await write.mutateAsync({
        path: wsPath(workspaceId, '/expected-payments'),
        idempotencyKey: idem.get(),
        body: { description: description.trim(), amountKobo, dueOn, incomeSourceId: sourceId || undefined },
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
        <Txt muted>Track money you’re owed, like an unpaid invoice. Nothing is added to your balance until you mark it received.</Txt>
        <ErrorBanner error={write.error} />
        <Field
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="e.g. Website project — final payment"
          maxLength={200}
          error={(touched && errors.description) || fromApi('description')}
        />
        <MoneyField label="Amount" value={amount} onChangeText={setAmount} error={(touched && errors.amount) || fromApi('amountKobo')} />
        <DateField label="Expected on" value={dueOn} onChange={setDueOn} today={today} quick="future" error={(touched && errors.dueOn) || fromApi('dueOn')} />
        {addingSource ? (
          <Stack gap={space.sm}>
            <ErrorBanner error={sourceError} />
            <Field label="New income source" value={newSource} onChangeText={setNewSource} placeholder="e.g. Acme Ltd" autoFocus />
            <Row>
              <Button title="Add source" size="sm" onPress={createSource} style={{ flex: 1 }} />
              <Button title="Cancel" size="sm" variant="ghost" onPress={() => setAddingSource(false)} style={{ flex: 1 }} />
            </Row>
          </Stack>
        ) : (
          <Stack gap={space.xs}>
            <SelectField label="From" value={sourceId} options={options} onChange={setSourceId} placeholder="Optional: client or source" allowClear />
            <Button title="New income source" size="sm" variant="ghost" onPress={() => setAddingSource(true)} style={{ alignSelf: 'flex-start' }} />
          </Stack>
        )}
      </Stack>
    </Screen>
  );
}
