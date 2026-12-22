import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Button, DateField, ErrorBanner, Field, MoneyField, Screen, SelectField, Stack } from '../../../components/ui';
import { ApiError } from '../../../lib/api';
import { isIsoDate, todayIn } from '../../../lib/dates';
import { parseNaira } from '../../../lib/money';
import { useAccounts, useWrite, wsPath } from '../../../lib/queries';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function NewGoal() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const accounts = useAccounts(workspaceId);
  const write = useWrite();

  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [accountId, setAccountId] = useState('');
  const [touched, setTouched] = useState(false);

  const options = useMemo(() => (accounts.data?.accounts ?? []).map((a) => ({ value: a.id, label: a.name })), [accounts.data]);
  const targetKobo = parseNaira(target);
  const errors = {
    name: !name.trim() ? 'Name the goal' : undefined,
    target: targetKobo === null ? 'Enter how much you want to save' : undefined,
    date: targetDate && !isIsoDate(targetDate) ? 'Use the format YYYY-MM-DD' : undefined,
  };
  const fromApi = (f: string) => (write.error instanceof ApiError ? write.error.field(f) : undefined);

  async function submit() {
    setTouched(true);
    if (Object.values(errors).some(Boolean) || targetKobo === null) return;
    try {
      await write.mutateAsync({
        path: wsPath(workspaceId, '/savings/goals'),
        body: { name: name.trim(), targetKobo, targetDate: targetDate || undefined, accountId: accountId || undefined },
      });
      router.back();
    } catch {
      // shown in the banner
    }
  }

  return (
    <Screen footer={<Button title="Create goal" onPress={submit} loading={write.isPending} />}>
      <Stack gap={space.lg}>
        <ErrorBanner error={write.error} />
        <Field label="What are you saving for?" value={name} onChangeText={setName} placeholder="e.g. Emergency fund, New laptop" error={(touched && errors.name) || fromApi('name')} />
        <MoneyField label="Target" value={target} onChangeText={setTarget} error={(touched && errors.target) || fromApi('targetKobo')} />
        <DateField
          label="Target date"
          value={targetDate}
          onChange={setTargetDate}
          today={today}
          quick="future"
          optional
          error={(touched && errors.date) || fromApi('targetDate')}
          hint="With a date, Ledgerly shows how much to put aside each month."
        />
        <SelectField
          label="Savings account"
          value={accountId}
          options={options}
          onChange={setAccountId}
          placeholder="Optional"
          allowClear
          hint="Link an account to move money into it when you contribute."
        />
      </Stack>
    </Screen>
  );
}
