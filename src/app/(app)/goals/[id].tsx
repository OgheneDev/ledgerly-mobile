import { Stack as RouterStack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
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
  Field,
  ListItem,
  Money,
  MoneyField,
  ProgressBar,
  Row,
  Screen,
  SectionHeader,
  Segmented,
  SelectField,
  Sheet,
  SkeletonList,
  Stack,
  Txt,
} from '../../../components/ui';
import { formatDate, isIsoDate, todayIn } from '../../../lib/dates';
import { formatNaira, parseNaira, ratio } from '../../../lib/money';
import { useAccounts, useContributions, useGoal, useIdempotencyKey, useWrite, wsPath } from '../../../lib/queries';
import type { Goal, GoalStatus } from '../../../lib/types';
import { space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function GoalDetail() {
  const c = useColors();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const goal = useGoal(workspaceId, id);
  const history = useContributions(workspaceId, id);
  const accounts = useAccounts(workspaceId, 'all');
  const write = useWrite();
  const [adding, setAdding] = useState<null | 'contribution' | 'withdrawal'>(null);

  if (goal.isPending) return <DetailSkeleton progress buttons={2} list={3} />;
  if (goal.isError) return <ErrorState error={goal.error} onRetry={() => goal.refetch()} />;
  const g = goal.data;
  const linked = accounts.data?.accounts.find((a) => a.id === g.accountId);

  function setStatus(status: GoalStatus, title: string, message: string) {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: () => write.mutate({ path: wsPath(workspaceId, `/savings/goals/${id}`), method: 'PATCH', body: { status } }) },
    ]);
  }

  return (
    <Screen onRefresh={() => Promise.all([goal.refetch(), history.refetch()])}>
      <RouterStack.Screen options={{ title: g.name }} />
      <Stack gap={space.lg}>
        <Card>
          <Row justify="space-between">
            <Txt variant="overline" muted>
              Saved
            </Txt>
            {g.status !== 'active' ? <Badge label={g.status[0].toUpperCase() + g.status.slice(1)} tone={g.status === 'completed' ? 'success' : 'neutral'} /> : null}
          </Row>
          <Money value={g.savedKobo} variant="display" style={{ marginTop: 4 }} />
          <Txt variant="caption" muted>
            of {formatNaira(g.targetKobo)} · {g.percentSaved}%
          </Txt>
          <View style={{ marginTop: space.md }}>
            <ProgressBar value={ratio(g.savedKobo, g.targetKobo)} tone="accent" height={10} />
          </View>
        </Card>

        <ErrorBanner error={write.error} />

        <Card style={{ paddingVertical: space.sm }}>
          <DetailRow label="Still to save">
            <Money value={g.remainingKobo} />
          </DetailRow>
          <Divider />
          <DetailRow label="Target date" value={g.targetDate ? formatDate(g.targetDate) : 'None'} />
          {g.monthlyNeededKobo ? (
            <>
              <Divider />
              <DetailRow label="Put aside monthly">
                <Money value={g.monthlyNeededKobo} />
              </DetailRow>
            </>
          ) : null}
          <Divider />
          <DetailRow label="Account" value={linked?.name ?? 'Not linked'} />
        </Card>

        {canEdit ? (
          <Stack gap={space.sm}>
            {g.status === 'active' ? (
              <Row>
                <Button title="Add money" style={{ flex: 1 }} onPress={() => setAdding('contribution')} />
                <Button title="Withdraw" variant="secondary" style={{ flex: 1 }} onPress={() => setAdding('withdrawal')} />
              </Row>
            ) : null}
            <Row>
              {g.status === 'active' ? (
                <Button title="Pause" variant="ghost" style={{ flex: 1 }} onPress={() => setStatus('paused', 'Pause goal?', 'You can resume it at any time.')} />
              ) : g.status !== 'archived' ? (
                <Button title="Make active" variant="ghost" style={{ flex: 1 }} onPress={() => setStatus('active', 'Resume goal?', 'You can add money to it again.')} />
              ) : null}
              {g.status !== 'completed' && g.status !== 'archived' ? (
                <Button title="Mark complete" variant="ghost" style={{ flex: 1 }} onPress={() => setStatus('completed', 'Mark as complete?', 'Well done. The goal stays in your history.')} />
              ) : null}
              {g.status !== 'archived' ? (
                <Button title="Archive" variant="ghost" style={{ flex: 1 }} onPress={() => setStatus('archived', 'Archive goal?', 'It will be hidden from your goals.')} />
              ) : (
                <Button title="Restore" variant="ghost" style={{ flex: 1 }} onPress={() => setStatus('active', 'Restore goal?', 'It will show with your goals again.')} />
              )}
            </Row>
          </Stack>
        ) : null}

        <SectionHeader title="History" />
        <Card padded={false}>
          {history.isPending ? (
            <SkeletonList rows={3} icon={false} />
          ) : history.data?.length ? (
            history.data.map((h, i) => (
              <View key={h.id}>
                {i > 0 ? <Divider /> : null}
                <ListItem
                  title={h.type === 'contribution' ? 'Added' : 'Withdrawn'}
                  subtitle={[formatDate(h.occurredOn), h.note, h.voided ? 'Voided' : null].filter(Boolean).join(' · ')}
                  right={
                    <Txt
                      variant="label"
                      weight="semibold"
                      color={h.voided ? c.textFaint : h.type === 'contribution' ? c.income : c.expense}
                      style={h.voided ? { textDecorationLine: 'line-through' } : undefined}
                    >
                      {h.type === 'contribution' ? '+' : '-'}
                      {formatNaira(h.amountKobo)}
                    </Txt>
                  }
                />
              </View>
            ))
          ) : (
            <Empty illustration="coins" title="No contributions yet" />
          )}
        </Card>
      </Stack>
      {adding ? <ContributionSheet goal={g} type={adding} workspaceId={workspaceId} timezone={workspace?.timezone} onClose={() => setAdding(null)} /> : null}
    </Screen>
  );
}

function ContributionSheet({
  goal,
  type: initialType,
  workspaceId,
  timezone,
  onClose,
}: {
  goal: Goal;
  type: 'contribution' | 'withdrawal';
  workspaceId: string;
  timezone?: string;
  onClose: () => void;
}) {
  const today = todayIn(timezone);
  const write = useWrite();
  const idem = useIdempotencyKey();
  const accounts = useAccounts(workspaceId);
  const [type, setType] = useState(initialType);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [transferAccountId, setTransferAccountId] = useState('');
  const options = useMemo(
    () => (accounts.data?.accounts ?? []).filter((a) => a.id !== goal.accountId).map((a) => ({ value: a.id, label: a.name })),
    [accounts.data, goal.accountId],
  );
  const amountKobo = parseNaira(amount);

  async function save() {
    if (amountKobo === null || !isIsoDate(date)) return;
    try {
      await write.mutateAsync({
        path: wsPath(workspaceId, `/savings/goals/${goal.id}/contributions`),
        idempotencyKey: idem.get(),
        body: {
          type,
          amountKobo,
          occurredOn: date,
          note: note.trim() || undefined,
          transferAccountId: goal.accountId && transferAccountId ? transferAccountId : undefined,
        },
      });
      idem.reset();
      onClose();
    } catch {
      // shown below; retry reuses the key
    }
  }

  return (
    <Sheet visible onClose={onClose} title={type === 'contribution' ? 'Add to goal' : 'Withdraw from goal'}>
      <Stack gap={space.md} style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
        <Segmented
          value={type}
          onChange={setType}
          options={[
            { value: 'contribution', label: 'Add' },
            { value: 'withdrawal', label: 'Withdraw' },
          ]}
        />
        <ErrorBanner error={write.error} />
        <MoneyField label="Amount" value={amount} onChangeText={setAmount} autoFocus />
        <DateField label="Date" value={date} onChange={setDate} today={today} />
        {goal.accountId ? (
          <SelectField
            label={type === 'contribution' ? 'Move money from' : 'Move money back to'}
            value={transferAccountId}
            options={options}
            onChange={setTransferAccountId}
            placeholder="Don't move money"
            allowClear
            hint="Left empty, this only sets aside money already in the goal's account."
          />
        ) : (
          <Txt variant="caption" muted>
            This earmarks money for the goal. It isn’t new income and doesn’t move money between accounts.
          </Txt>
        )}
        <Field label="Note" value={note} onChangeText={setNote} placeholder="Optional" maxLength={200} />
        <Button title="Save" onPress={save} loading={write.isPending} disabled={amountKobo === null} />
      </Stack>
    </Sheet>
  );
}
