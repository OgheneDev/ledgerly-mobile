import { Stack as RouterStack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { DetailSkeleton } from '../../../components/skeletons';
import {
  Badge,
  Button,
  Card,
  Chip,
  DetailRow,
  Divider,
  ErrorBanner,
  ErrorState,
  Field,
  Money,
  MoneyField,
  ProgressBar,
  Row,
  Screen,
  SectionHeader,
  Sheet,
  Stack,
  ToggleRow,
  Txt,
} from '../../../components/ui';
import { formatDate } from '../../../lib/dates';
import { formatNaira, maskNaira, parseNaira, ratio, toBig, toInput } from '../../../lib/money';
import { useBudget, useWrite, wsPath } from '../../../lib/queries';
import type { Budget, Usage } from '../../../lib/types';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function BudgetDetail() {
  const router = useRouter();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const budget = useBudget(workspaceId, id);
  const write = useWrite();
  const [editing, setEditing] = useState(false);

  if (budget.isPending) return <DetailSkeleton progress rows={0} list={4} />;
  if (budget.isError) return <ErrorState error={budget.error} onRetry={() => budget.refetch()} />;
  const b = budget.data;
  const p = b.performance;

  function archive() {
    Alert.alert('Archive budget?', 'It stops tracking spending. Your transactions are not affected.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Archive',
        style: 'destructive',
        onPress: async () => {
          try {
            await write.mutateAsync({ path: wsPath(workspaceId, `/budgets/${id}/archive`) });
            router.back();
          } catch {
            // shown in the banner
          }
        },
      },
    ]);
  }

  return (
    <Screen onRefresh={() => budget.refetch()}>
      <RouterStack.Screen options={{ title: b.name }} />
      <Stack gap={space.lg}>
        <ErrorBanner error={write.error} />
        {p ? (
          <Card>
            <Row justify="space-between">
              <Txt variant="caption" muted>
                {formatDate(p.period.from)} – {formatDate(p.period.to)}
              </Txt>
              <Txt variant="caption" muted>
                {p.daysLeft} days left
              </Txt>
            </Row>
            <UsageBlock usage={p.total} alert={b.alertPercent} big />
          </Card>
        ) : (
          <Card>
            <Txt muted>This budget isn’t running today ({b.archivedAt ? 'archived' : 'outside its dates'}).</Txt>
          </Card>
        )}

        {p && p.categories.length ? (
          <>
            <SectionHeader title="By category" />
            <Card padded={false}>
              {p.categories.map((cat, i) => (
                <View key={cat.categoryId}>
                  {i > 0 ? <Divider /> : null}
                  <View style={{ padding: space.lg }}>
                    <Txt variant="label">{cat.name}</Txt>
                    <UsageBlock usage={cat} alert={b.alertPercent} />
                  </View>
                </View>
              ))}
            </Card>
          </>
        ) : null}

        <SectionHeader title="Settings" />
        <Card style={{ paddingVertical: space.sm }}>
          <DetailRow label="Period" value={b.period[0].toUpperCase() + b.period.slice(1)} />
          <Divider />
          <DetailRow label="Started" value={formatDate(b.startsOn)} />
          <Divider />
          <DetailRow label="Ends" value={b.endsOn ? formatDate(b.endsOn) : 'Ongoing'} />
          <Divider />
          <DetailRow label="Limit">
            <Money value={b.totalLimitKobo} />
          </DetailRow>
          <Divider />
          <DetailRow label="Alert at" value={`${b.alertPercent}%`} />
          <Divider />
          <DetailRow label="Rollover" value={b.rollover ? 'On' : 'Off'} />
        </Card>

        {canEdit && !b.archivedAt ? (
          <Row>
            <Button title="Edit" variant="secondary" style={{ flex: 1 }} onPress={() => setEditing(true)} />
            <Button title="Archive" variant="danger" style={{ flex: 1 }} onPress={archive} />
          </Row>
        ) : null}
      </Stack>
      {editing ? <EditBudget workspaceId={workspaceId} budget={b} onClose={() => setEditing(false)} /> : null}
    </Screen>
  );
}

function UsageBlock({ usage, alert, big }: { usage: Usage; alert: number; big?: boolean }) {
  const remaining = toBig(usage.remainingKobo);
  const over = remaining < 0n;
  const tone = over ? 'danger' : usage.percentUsed >= alert ? 'warning' : 'primary';
  return (
    <View style={{ gap: 8, marginTop: big ? space.md : 6 }}>
      <Row justify="space-between" align="flex-end">
        <View>
          <Txt variant="caption" muted>
            {over ? 'Over by' : 'Left to spend'}
          </Txt>
          <Money value={over ? -remaining : remaining} variant={big ? 'title' : 'label'} tone={over ? 'expense' : undefined} />
        </View>
        {over ? <Badge label="Over budget" tone="danger" /> : <Txt variant="caption" muted>{usage.percentUsed}% used</Txt>}
      </Row>
      <ProgressBar value={ratio(usage.spentKobo, usage.availableKobo)} tone={tone} height={big ? 8 : 6} />
      <Txt variant="caption" faint>
        {formatNaira(usage.spentKobo)} spent of {formatNaira(usage.availableKobo)}
        {toBig(usage.carriedKobo) > 0n ? ` (incl. ${formatNaira(usage.carriedKobo, { whole: true })} rolled over)` : ''}
      </Txt>
    </View>
  );
}

function EditBudget({ workspaceId, budget, onClose }: { workspaceId: string; budget: Budget; onClose: () => void }) {
  const write = useWrite();
  const [name, setName] = useState(budget.name);
  const [total, setTotal] = useState(maskNaira(toInput(budget.totalLimitKobo)));
  const [alertPercent, setAlertPercent] = useState(budget.alertPercent);
  const [rollover, setRollover] = useState(budget.rollover);

  async function save() {
    const totalKobo = parseNaira(total);
    if (totalKobo === null || !name.trim()) return;
    const body: Record<string, unknown> = {};
    if (name.trim() !== budget.name) body.name = name.trim();
    if (String(totalKobo) !== budget.totalLimitKobo) body.totalLimitKobo = totalKobo;
    if (alertPercent !== budget.alertPercent) body.alertPercent = alertPercent;
    if (rollover !== budget.rollover) body.rollover = rollover;
    if (!Object.keys(body).length) return onClose();
    try {
      await write.mutateAsync({ path: wsPath(workspaceId, `/budgets/${budget.id}`), method: 'PATCH', body });
      onClose();
    } catch {
      // shown below
    }
  }

  return (
    <Sheet visible onClose={onClose} title="Edit budget">
      <Stack gap={space.md} style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
        <ErrorBanner error={write.error} />
        <Field label="Name" value={name} onChangeText={setName} />
        <MoneyField label="Total limit" value={total} onChangeText={setTotal} />
        <Txt variant="label" muted>
          Alert at
        </Txt>
        <Row wrap>
          {[50, 70, 80, 90, 100].map((p) => (
            <Chip key={p} label={`${p}%`} selected={alertPercent === p} onPress={() => setAlertPercent(p)} />
          ))}
        </Row>
        <ToggleRow label="Roll over what's left" value={rollover} onChange={setRollover} />
        <Button title="Save" onPress={save} loading={write.isPending} />
      </Stack>
    </Sheet>
  );
}
