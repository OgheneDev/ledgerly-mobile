import { Stack as RouterStack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { frequencyLabel, obligationKindLabel, occurrenceLabel, occurrenceTone } from '../../../components/labels';
import { DetailSkeleton } from '../../../components/skeletons';
import {
  Badge,
  Button,
  Card,
  DateField,
  DetailRow,
  Divider,
  ErrorBanner,
  ErrorState,
  ListItem,
  Money,
  MoneyField,
  Screen,
  SectionHeader,
  SelectField,
  Sheet,
  Stack,
  Txt,
} from '../../../components/ui';
import { formatDate, isIsoDate, relativeDay, todayIn } from '../../../lib/dates';
import { formatNaira, maskNaira, parseNaira, toBig, toInput } from '../../../lib/money';
import { useAccounts, useIdempotencyKey, useObligation, useWrite, wsPath } from '../../../lib/queries';
import type { Occurrence } from '../../../lib/types';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function BillDetail() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const obligation = useObligation(workspaceId, id);
  const write = useWrite();
  const [paying, setPaying] = useState<Occurrence | null>(null);
  const [showAll, setShowAll] = useState(false);

  if (obligation.isPending) return <DetailSkeleton rows={4} list={3} />;
  if (obligation.isError) return <ErrorState error={obligation.error} onRetry={() => obligation.refetch()} />;
  const o = obligation.data;
  const occurrences = [...o.occurrences].sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  const open = occurrences.filter((x) => x.status === 'due' || x.status === 'overdue');
  const done = occurrences.filter((x) => x.status === 'paid' || x.status === 'cancelled').reverse();
  const list = showAll ? [...open, ...done] : [...open.slice(0, 6), ...done.slice(0, 3)];

  function cancelObligation() {
    Alert.alert(`Cancel ${o.name}?`, 'No more due dates will be created. Payments already made stay in your records.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel it', style: 'destructive', onPress: () => write.mutate({ path: wsPath(workspaceId, `/obligations/${id}/cancel`) }) },
    ]);
  }

  function skip(occ: Occurrence) {
    const skipping = occ.status !== 'cancelled';
    Alert.alert(skipping ? 'Skip this one?' : 'Bring it back?', `${formatDate(occ.dueOn)}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: skipping ? 'Skip' : 'Restore',
        onPress: () =>
          write.mutate({ path: wsPath(workspaceId, `/obligation-occurrences/${occ.id}`), method: 'PATCH', body: { cancelled: skipping } }),
      },
    ]);
  }

  return (
    <Screen onRefresh={() => obligation.refetch()}>
      <RouterStack.Screen options={{ title: o.name }} />
      <Stack gap={space.lg}>
        <Card>
          <Txt variant="overline" muted>
            {obligationKindLabel[o.kind]} · {frequencyLabel[o.frequency]}
          </Txt>
          {o.nextDue ? (
            <>
              <Money value={o.nextDue.amountKobo} variant="display" style={{ marginTop: 4 }} />
              <Txt muted>Next due {relativeDay(o.nextDue.dueOn, today).toLowerCase()}</Txt>
            </>
          ) : (
            <Txt variant="title" style={{ marginTop: 4 }}>
              {o.cancelledAt ? 'Cancelled' : 'Nothing due'}
            </Txt>
          )}
          {o.overdueCount ? (
            <View style={{ marginTop: space.sm }}>
              <Badge label={`${o.overdueCount} overdue`} tone="danger" />
            </View>
          ) : null}
        </Card>

        <ErrorBanner error={write.error} />

        <Card style={{ paddingVertical: space.sm }}>
          {o.payee ? (
            <>
              <DetailRow label={o.kind === 'debt' ? 'Lender' : 'Payee'} value={o.payee} />
              <Divider />
            </>
          ) : null}
          <DetailRow label="Amount">
            <Money value={o.amountKobo} />
          </DetailRow>
          {o.kind === 'debt' ? (
            <>
              <Divider />
              <DetailRow label="Total owed at start">
                <Money value={o.principalKobo} />
              </DetailRow>
              <Divider />
              <DetailRow label="Repaid">
                <Money value={o.paidKobo} />
              </DetailRow>
              <Divider />
              <DetailRow label="Still owed">
                <Money value={o.outstandingKobo} />
              </DetailRow>
            </>
          ) : null}
          <Divider />
          <DetailRow label="First due" value={formatDate(o.firstDueOn)} />
          {o.endsOn ? (
            <>
              <Divider />
              <DetailRow label="Ends" value={formatDate(o.endsOn)} />
            </>
          ) : null}
          <Divider />
          <DetailRow label="Reminder" value={o.reminderDays === 0 ? 'On the day' : `${o.reminderDays} days before`} />
        </Card>

        <SectionHeader title="Due dates" />
        <Card padded={false}>
          {list.length ? (
            list.map((occ, i) => {
              const left = toBig(occ.amountKobo) - toBig(occ.paidKobo);
              const payable = canEdit && (occ.status === 'due' || occ.status === 'overdue');
              return (
                <View key={occ.id}>
                  {i > 0 ? <Divider /> : null}
                  <ListItem
                    title={formatDate(occ.dueOn)}
                    subtitle={toBig(occ.paidKobo) > 0n && left > 0n ? `Part paid · ${formatNaira(left)} left` : relativeDay(occ.dueOn, today)}
                    onPress={payable ? () => setPaying(occ) : canEdit && occ.status === 'cancelled' ? () => skip(occ) : undefined}
                    right={
                      <View style={{ alignItems: 'flex-end', gap: 3 }}>
                        <Money value={occ.amountKobo} />
                        <Badge label={occurrenceLabel[occ.status]} tone={occurrenceTone(occ.status)} />
                      </View>
                    }
                  />
                </View>
              );
            })
          ) : (
            <Txt muted style={{ padding: space.lg }}>
              No due dates yet.
            </Txt>
          )}
        </Card>
        {occurrences.length > list.length ? <Button title="Show all" variant="ghost" onPress={() => setShowAll(true)} /> : null}
        {canEdit && open.length ? (
          <Txt variant="caption" faint align="center">
            Tap a due date to record a payment or skip it.
          </Txt>
        ) : null}
        {canEdit && !o.cancelledAt ? <Button title={`Cancel this ${obligationKindLabel[o.kind].toLowerCase()}`} variant="danger" onPress={cancelObligation} /> : null}
      </Stack>
      {paying ? (
        <PaySheet
          occurrence={paying}
          workspaceId={workspaceId}
          today={today}
          onSkip={() => {
            const occ = paying;
            setPaying(null);
            skip(occ);
          }}
          onClose={() => setPaying(null)}
        />
      ) : null}
    </Screen>
  );
}

function PaySheet({
  occurrence,
  workspaceId,
  today,
  onSkip,
  onClose,
}: {
  occurrence: Occurrence;
  workspaceId: string;
  today: string;
  onSkip: () => void;
  onClose: () => void;
}) {
  const write = useWrite();
  const idem = useIdempotencyKey();
  const accounts = useAccounts(workspaceId);
  const unpaid = toBig(occurrence.amountKobo) - toBig(occurrence.paidKobo);
  const [amount, setAmount] = useState(maskNaira(toInput(unpaid)));
  const [accountId, setAccountId] = useState('');
  const [date, setDate] = useState(today);
  const options = useMemo(() => (accounts.data?.accounts ?? []).map((a) => ({ value: a.id, label: a.name })), [accounts.data]);
  const amountKobo = parseNaira(amount);

  async function pay() {
    if (!accountId || amountKobo === null || !isIsoDate(date)) return;
    try {
      await write.mutateAsync({
        path: wsPath(workspaceId, `/obligation-occurrences/${occurrence.id}/pay`),
        idempotencyKey: idem.get(),
        body: { accountId, amountKobo, occurredOn: date },
      });
      idem.reset();
      onClose();
    } catch {
      // shown below
    }
  }

  return (
    <Sheet visible onClose={onClose} title={`Pay ${occurrence.name}`}>
      <Stack gap={space.md} style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
        <Txt muted>Due {formatDate(occurrence.dueOn)}. Paying records an expense from the account you choose.</Txt>
        <ErrorBanner error={write.error} />
        <SelectField label="Paid from" value={accountId} options={options} onChange={setAccountId} placeholder="Choose an account" />
        <MoneyField label="Amount" value={amount} onChangeText={setAmount} hint="Pay less to record a part payment." />
        <DateField label="Paid on" value={date} onChange={setDate} today={today} />
        <Button title="Record payment" onPress={pay} loading={write.isPending} disabled={!accountId || amountKobo === null} />
        <Button title="Skip this one" variant="ghost" onPress={onSkip} />
      </Stack>
    </Sheet>
  );
}
