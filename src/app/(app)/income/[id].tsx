import { Stack as RouterStack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { paymentLabel, paymentTone } from '../../../components/labels';
import { DetailSkeleton } from '../../../components/skeletons';
import {
  Badge,
  Button,
  Card,
  DateField,
  DetailRow,
  Divider,
  Empty,
  ErrorBanner,
  ErrorState,
  Money,
  MoneyField,
  Screen,
  SelectField,
  Stack,
  Txt,
} from '../../../components/ui';
import { formatDate, isIsoDate, todayIn } from '../../../lib/dates';
import { maskNaira, parseNaira, toBig, toInput } from '../../../lib/money';
import { useAccounts, useCategories, useExpectedPayments, useIdempotencyKey, useWrite, wsPath } from '../../../lib/queries';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function ExpectedPaymentDetail() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const list = useExpectedPayments(workspaceId);
  const accounts = useAccounts(workspaceId);
  const categories = useCategories(workspaceId, 'income');
  const write = useWrite();
  const idem = useIdempotencyKey();

  const payment = list.data?.items.find((p) => p.id === id);
  const [amount, setAmount] = useState<string | null>(null);
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(today);

  const accountOptions = useMemo(() => (accounts.data?.accounts ?? []).map((a) => ({ value: a.id, label: a.name })), [accounts.data]);
  const categoryOptions = useMemo(() => (categories.data ?? []).map((x) => ({ value: x.id, label: x.name })), [categories.data]);

  if (list.isPending) return <DetailSkeleton />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  if (!payment) return <Empty illustration="search" title="Payment not found" />;

  const open = payment.status !== 'received' && payment.status !== 'cancelled';
  const amountText = amount ?? maskNaira(toInput(payment.outstandingKobo));
  const amountKobo = parseNaira(amountText);

  async function receive() {
    if (!accountId || amountKobo === null || !isIsoDate(date)) return;
    try {
      await write.mutateAsync({
        path: wsPath(workspaceId, `/expected-payments/${id}/receive`),
        idempotencyKey: idem.get(),
        body: { accountId, amountKobo, occurredOn: date, categoryId: categoryId || undefined },
      });
      idem.reset();
      setAmount(null);
    } catch {
      // shown in the banner
    }
  }

  function cancel() {
    Alert.alert('Cancel this payment?', "Use this when you no longer expect the money. Anything already received is kept.", [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel payment', style: 'destructive', onPress: () => write.mutate({ path: wsPath(workspaceId, `/expected-payments/${id}/cancel`) }) },
    ]);
  }

  return (
    <Screen onRefresh={() => list.refetch()}>
      <RouterStack.Screen options={{ title: payment.sourceName ?? 'Expected payment' }} />
      <Stack gap={space.lg}>
        <Card>
          <Badge label={paymentLabel[payment.status]} tone={paymentTone(payment.status)} />
          <Txt variant="heading" style={{ marginTop: space.sm }}>
            {payment.description}
          </Txt>
          <Money value={open ? payment.outstandingKobo : payment.amountKobo} variant="display" style={{ marginTop: 4 }} />
          <Txt muted>{open ? `Outstanding · expected ${formatDate(payment.dueOn)}` : `Expected ${formatDate(payment.dueOn)}`}</Txt>
        </Card>

        <Card style={{ paddingVertical: space.sm }}>
          <DetailRow label="Total">
            <Money value={payment.amountKobo} />
          </DetailRow>
          <Divider />
          <DetailRow label="Received">
            <Money value={payment.receivedKobo} />
          </DetailRow>
          {payment.sourceName ? (
            <>
              <Divider />
              <DetailRow label="From" value={payment.sourceName} />
            </>
          ) : null}
        </Card>

        <ErrorBanner error={write.error} />

        {open && canEdit ? (
          <Card>
            <Stack gap={space.md}>
              <Txt variant="heading">Record money received</Txt>
              <SelectField label="Paid into" value={accountId} options={accountOptions} onChange={setAccountId} placeholder="Choose an account" />
              <MoneyField
                label="Amount"
                value={amountText}
                onChangeText={setAmount}
                hint={toBig(payment.receivedKobo) > 0n ? 'Part payments are fine.' : 'Enter less for a part payment.'}
              />
              <DateField label="Received on" value={date} onChange={setDate} today={today} />
              <SelectField label="Category" value={categoryId} options={categoryOptions} onChange={setCategoryId} placeholder="Optional" allowClear />
              <Button title="Mark as received" onPress={receive} loading={write.isPending} disabled={!accountId || amountKobo === null} />
            </Stack>
          </Card>
        ) : null}
        {open && canEdit ? <Button title="Cancel this payment" variant="danger" onPress={cancel} /> : null}
        <View />
      </Stack>
    </Screen>
  );
}
