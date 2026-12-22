import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, DateField, ErrorBanner, MoneyField, Screen, Stack, Txt } from '../../../components/ui';
import { api } from '../../../lib/api';
import { isIsoDate, todayIn } from '../../../lib/dates';
import { parseSignedNaira } from '../../../lib/money';
import { useAccount, wsPath } from '../../../lib/queries';
import type { Reconciliation } from '../../../lib/types';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function StartReconciliation() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { accountId = '' } = useLocalSearchParams<{ accountId: string }>();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const account = useAccount(workspaceId, accountId);
  const [date, setDate] = useState(today);
  const [balance, setBalance] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const balanceKobo = balance.trim() ? parseSignedNaira(balance) : null;
  const valid = isIsoDate(date) && date <= today && balanceKobo !== null;

  async function start() {
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      const session = await api<Reconciliation>(wsPath(workspaceId, `/accounts/${accountId}/reconciliations`), {
        method: 'POST',
        body: { statementDate: date, statementBalanceKobo: balanceKobo },
      });
      void queryClient.invalidateQueries({ queryKey: ['ws', workspaceId, 'reconciliations', accountId] });
      router.replace({ pathname: '/reconcile/[id]', params: { id: session.id } });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen footer={<Button title="Start" onPress={start} loading={busy} disabled={!valid} />}>
      <Stack gap={space.lg}>
        <Txt muted>
          Take the closing balance from your {account.data?.name ?? 'bank'} statement. Next you'll tick off each transaction that appears
          on it, until Ledgerly's figure matches the statement.
        </Txt>
        <ErrorBanner error={error} />
        <DateField
          label="Statement date"
          value={date}
          onChange={setDate}
          today={today}
          error={date > today ? 'The statement date cannot be in the future' : undefined}
        />
        <MoneyField
          label="Closing balance on the statement"
          value={balance}
          onChangeText={setBalance}
          allowNegative
          hint="Start with a minus sign if the account was overdrawn."
        />
      </Stack>
    </Screen>
  );
}
