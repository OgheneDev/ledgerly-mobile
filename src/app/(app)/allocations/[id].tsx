import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowRight, Check } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { AllocationLines, buildLines, lineFromTarget, type AllocationLine } from '../../../components/allocation-lines';
import { DetailSkeleton } from '../../../components/skeletons';
import { Badge, Button, Card, DateField, Divider, ErrorBanner, ErrorState, ListItem, Money, ProgressBar, Row, Screen, SectionHeader, Sheet, Stack, Txt } from '../../../components/ui';
import { formatDate, todayIn } from '../../../lib/dates';
import { formatNaira, maskNaira, ratio, toBig, toInput } from '../../../lib/money';
import { useAccounts, useAllocation, useBudgets, useGoals, useIdempotencyKey, useWrite, wsPath } from '../../../lib/queries';
import type { Allocation } from '../../../lib/types';
import { space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function AllocationDetail() {
  const c = useColors();
  const router = useRouter();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const allocation = useAllocation(workspaceId, id);
  const accounts = useAccounts(workspaceId, 'all');
  const goals = useGoals(workspaceId);
  const budgets = useBudgets(workspaceId);
  const write = useWrite();
  const [editing, setEditing] = useState(false);
  const [moving, setMoving] = useState<Allocation['items'][number] | null>(null);

  const names = useMemo(
    () => ({
      account: (x: string) => accounts.data?.accounts.find((a) => a.id === x)?.name,
      goal: (x: string) => goals.data?.find((g) => g.id === x)?.name,
      budget: (x: string) => budgets.data?.find((b) => b.id === x)?.name,
    }),
    [accounts.data, goals.data, budgets.data],
  );

  if (allocation.isPending) return <DetailSkeleton progress rows={0} list={4} />;
  if (allocation.isError) return <ErrorState error={allocation.error} onRetry={() => allocation.refetch()} />;
  const a = allocation.data;
  const left = toBig(a.unallocatedKobo);
  const anyMoved = a.items.some((i) => i.transferred);
  const voided = a.incomeStatus !== 'posted';

  function remove() {
    Alert.alert('Delete this plan?', 'No money moves either way.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await write.mutateAsync({ path: wsPath(workspaceId, `/allocations/${id}`), method: 'DELETE' });
            router.back();
          } catch {
            // shown in the banner
          }
        },
      },
    ]);
  }

  return (
    <Screen onRefresh={() => allocation.refetch()}>
      <Stack gap={space.lg}>
        <Card onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: a.transactionId } })}>
          <Txt variant="caption" muted>
            {formatDate(a.occurredOn)}
          </Txt>
          <Txt variant="label">{a.description}</Txt>
          <Money value={a.incomeKobo} variant="title" tone="income" />
          <View style={{ marginVertical: space.sm }}>
            <ProgressBar value={ratio(a.allocatedKobo, a.incomeKobo)} tone="accent" height={8} />
          </View>
          <Row justify="space-between">
            <Txt variant="caption" muted>
              Planned {formatNaira(a.allocatedKobo)}
            </Txt>
            <Txt variant="caption" muted>
              {left > 0n ? `${formatNaira(left)} unplanned` : 'Fully planned'}
            </Txt>
          </Row>
          {voided ? (
            <View style={{ marginTop: space.sm }}>
              <Badge label="This income was voided" tone="danger" />
            </View>
          ) : null}
        </Card>

        <ErrorBanner error={write.error} />

        <SectionHeader title="The plan" />
        <Card padded={false}>
          {a.items.map((item, i) => {
            const target = item.accountId
              ? `to ${names.account(item.accountId) ?? 'account'}`
              : item.goalId
                ? `for ${names.goal(item.goalId) ?? 'goal'}`
                : item.budgetId
                  ? `for ${names.budget(item.budgetId) ?? 'budget'}`
                  : undefined;
            return (
              <View key={item.id}>
                {i > 0 ? <Divider /> : null}
                <ListItem
                  title={item.name}
                  subtitle={target}
                  right={
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Money value={item.amountKobo} />
                      {item.transferred ? (
                        <Row gap={4}>
                          <Check size={14} color={c.primary} />
                          <Txt variant="caption" color={c.primary}>
                            Moved
                          </Txt>
                        </Row>
                      ) : item.accountId && canEdit && !voided ? (
                        <Button title="Move money" size="sm" variant="secondary" onPress={() => setMoving(item)} icon={<ArrowRight size={14} color={c.text} />} />
                      ) : null}
                    </View>
                  }
                />
              </View>
            );
          })}
        </Card>
        <Txt variant="caption" faint>
          Moving money records a transfer out of the account this income was paid into.
        </Txt>

        {canEdit && !voided ? (
          <Row>
            <Button title="Adjust amounts" variant="secondary" style={{ flex: 1 }} onPress={() => setEditing(true)} disabled={anyMoved} />
            <Button title="Delete plan" variant="danger" style={{ flex: 1 }} onPress={remove} disabled={anyMoved} />
          </Row>
        ) : null}
        {anyMoved ? (
          <Txt variant="caption" muted>
            Some money has already been moved for this plan. Void those transfers first to change or delete it.
          </Txt>
        ) : null}
      </Stack>

      {editing ? <AdjustSheet allocation={a} workspaceId={workspaceId} onClose={() => setEditing(false)} /> : null}
      {moving ? (
        <MoveSheet
          workspaceId={workspaceId}
          allocationId={id}
          item={moving}
          accountName={names.account(moving.accountId ?? '')}
          today={today}
          onClose={() => setMoving(null)}
        />
      ) : null}
    </Screen>
  );
}

function AdjustSheet({ allocation, workspaceId, onClose }: { allocation: Allocation; workspaceId: string; onClose: () => void }) {
  const c = useColors();
  const write = useWrite();
  const [lines, setLines] = useState<AllocationLine[]>(
    allocation.items.map((i, n) => ({
      key: n,
      name: i.name,
      method: 'fixed',
      value: maskNaira(toInput(i.amountKobo)),
      ...lineFromTarget(i),
    })),
  );
  const built = buildLines(lines, false);
  const over = built.fixedTotal > Number(allocation.incomeKobo);

  async function save() {
    if (!built.items || built.error || over) return;
    try {
      await write.mutateAsync({ path: wsPath(workspaceId, `/allocations/${allocation.id}/items`), method: 'PUT', body: { items: built.items } });
      onClose();
    } catch {
      // shown below
    }
  }

  return (
    <Sheet visible onClose={onClose} title="Adjust the plan">
      <ScrollView style={{ maxHeight: 560 }} keyboardShouldPersistTaps="handled">
        <Stack gap={space.md} style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
          <ErrorBanner error={write.error} />
          <AllocationLines workspaceId={workspaceId} lines={lines} onChange={setLines} allowPercent={false} incomeKobo={Number(allocation.incomeKobo)} />
          {built.error || over ? (
            <Txt variant="caption" color={c.danger}>
              {built.error ?? "That's more than the payment."}
            </Txt>
          ) : null}
          <Button title="Save" onPress={save} loading={write.isPending} />
        </Stack>
      </ScrollView>
    </Sheet>
  );
}

function MoveSheet({
  workspaceId,
  allocationId,
  item,
  accountName,
  today,
  onClose,
}: {
  workspaceId: string;
  allocationId: string;
  item: Allocation['items'][number];
  accountName?: string;
  today: string;
  onClose: () => void;
}) {
  const write = useWrite();
  const idem = useIdempotencyKey();
  const [date, setDate] = useState(today);

  async function move() {
    try {
      await write.mutateAsync({
        path: wsPath(workspaceId, `/allocations/${allocationId}/items/${item.id}/transfer`),
        idempotencyKey: idem.get(),
        body: { occurredOn: date },
      });
      idem.reset();
      onClose();
    } catch {
      // shown below
    }
  }

  return (
    <Sheet visible onClose={onClose} title={`Move ${item.name}`}>
      <Stack gap={space.md} style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
        <Txt muted>
          Records a transfer of {formatNaira(item.amountKobo)} to {accountName ?? 'the linked account'}. Do the same move in your bank app.
        </Txt>
        <ErrorBanner error={write.error} />
        <DateField label="Moved on" value={date} onChange={setDate} today={today} />
        <Button title="Record transfer" onPress={move} loading={write.isPending} />
      </Stack>
    </Sheet>
  );
}
