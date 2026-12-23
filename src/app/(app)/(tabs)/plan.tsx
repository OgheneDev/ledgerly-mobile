import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarClock } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { obligationKindLabel, occurrenceLabel, occurrenceTone, paymentLabel, paymentTone, frequencyLabel } from '../../../components/labels';
import { BudgetsSkeleton, GoalsSkeleton, IncomeSkeleton, ListCardSkeleton } from '../../../components/skeletons';
import { WorkspaceHeader } from '../../../components/workspace-header';
import {
  Badge,
  Button,
  Card,
  Divider,
  Empty,
  ErrorState,
  IconBadge,
  ListItem,
  Money,
  ProgressBar,
  ProgressRing,
  Row,
  Screen,
  Segmented,
  Stack,
  Txt,
} from '../../../components/ui';
import { formatDate, relativeDay, todayIn } from '../../../lib/dates';
import { formatNaira, ratio, toBig } from '../../../lib/money';
import { useBudgets, useExpectedPayments, useGoals, useObligations } from '../../../lib/queries';
import { space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

type Tab = 'budgets' | 'goals' | 'bills' | 'income';
const TABS: Tab[] = ['budgets', 'goals', 'bills', 'income'];

export default function Plan() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const requested = params.tab && TABS.includes(params.tab as Tab) ? (params.tab as Tab) : null;
  const [tab, setTab] = useState<Tab>(requested ?? 'budgets');
  // A link that names a tab (e.g. from the Overview) switches to it, also when this screen is already open.
  const [lastRequested, setLastRequested] = useState(requested);
  if (requested !== lastRequested) {
    setLastRequested(requested);
    if (requested) setTab(requested);
  }

  return (
    <Screen safeTop>
      <WorkspaceHeader title="Plan" />
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'budgets', label: 'Budgets' },
          { value: 'goals', label: 'Goals' },
          { value: 'bills', label: 'Bills' },
          { value: 'income', label: 'Income' },
        ]}
      />
      <View style={{ marginTop: space.lg }}>
        {tab === 'budgets' ? <Budgets /> : tab === 'goals' ? <Goals /> : tab === 'bills' ? <Bills /> : <Income />}
      </View>
    </Screen>
  );
}

function AddButton({ title, href }: { title: string; href: '/budgets/new' | '/goals/new' | '/bills/new' | '/income/new' }) {
  const router = useRouter();
  const { canEdit } = useWorkspace();
  if (!canEdit) return null;
  return <Button title={title} variant="secondary" onPress={() => router.push(href)} style={{ marginTop: space.md }} />;
}

function Budgets() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const budgets = useBudgets(workspace?.id ?? '');
  if (budgets.isPending) return <BudgetsSkeleton />;
  if (budgets.isError) return <ErrorState error={budgets.error} onRetry={() => budgets.refetch()} />;

  return (
    <Stack gap={space.sm}>
      {budgets.data.length === 0 ? (
        <Card>
          <Empty illustration="budget" title="No budgets yet" body="Set a spending limit for the week, the month or a custom period, overall and by category." />
        </Card>
      ) : (
        budgets.data.map((b) => {
          const p = b.performance;
          const over = p ? toBig(p.total.remainingKobo) < 0n : false;
          return (
            <Card key={b.id} onPress={() => router.push({ pathname: '/budgets/[id]', params: { id: b.id } })}>
              <Row justify="space-between" style={{ marginBottom: 8 }}>
                <View style={{ flex: 1 }}>
                  <Txt variant="label">{b.name}</Txt>
                  <Txt variant="caption" muted>
                    {p ? `${formatDate(p.period.from)} – ${formatDate(p.period.to)}` : 'Not running today'}
                  </Txt>
                </View>
                {p ? (
                  over ? (
                    <Badge label="Over" tone="danger" />
                  ) : p.total.percentUsed >= b.alertPercent ? (
                    <Badge label={`${p.total.percentUsed}%`} tone="warning" />
                  ) : (
                    <Badge label={`${p.total.percentUsed}%`} tone="success" />
                  )
                ) : null}
              </Row>
              {p ? (
                <>
                  <ProgressBar value={ratio(p.total.spentKobo, p.total.availableKobo)} tone={over ? 'danger' : p.total.percentUsed >= b.alertPercent ? 'warning' : 'primary'} />
                  <Row justify="space-between" style={{ marginTop: 6 }}>
                    <Txt variant="caption" muted>
                      {formatNaira(p.total.spentKobo, { whole: true })} of {formatNaira(p.total.availableKobo, { whole: true })}
                    </Txt>
                    <Txt variant="caption" muted>
                      {p.daysLeft} days left
                    </Txt>
                  </Row>
                </>
              ) : null}
            </Card>
          );
        })
      )}
      <AddButton title="New budget" href="/budgets/new" />
    </Stack>
  );
}

function Goals() {
  const c = useColors();
  const router = useRouter();
  const { workspace } = useWorkspace();
  const goals = useGoals(workspace?.id ?? '');
  if (goals.isPending) return <GoalsSkeleton />;
  if (goals.isError) return <ErrorState error={goals.error} onRetry={() => goals.refetch()} />;

  return (
    <Stack gap={space.sm}>
      {goals.data.length === 0 ? (
        <Card>
          <Empty illustration="jar" title="No savings goals yet" body="Name what you're saving for, set a target and track every contribution." />
        </Card>
      ) : (
        goals.data.map((g) => (
          <Card key={g.id} onPress={() => router.push({ pathname: '/goals/[id]', params: { id: g.id } })}>
            <Row gap={space.lg}>
              <ProgressRing value={ratio(g.savedKobo, g.targetKobo)} size={64} stroke={7} color={g.status === 'completed' ? c.income : undefined}>
                <Txt variant="caption" weight="bold">
                  {g.percentSaved}%
                </Txt>
              </ProgressRing>
              <View style={{ flex: 1, gap: 2 }}>
                <Row justify="space-between" align="flex-start">
                  <Txt variant="label" numberOfLines={1} style={{ flex: 1 }}>
                    {g.name}
                  </Txt>
                  {g.status !== 'active' ? (
                    <Badge label={g.status[0].toUpperCase() + g.status.slice(1)} tone={g.status === 'completed' ? 'success' : 'neutral'} />
                  ) : null}
                </Row>
                <Txt variant="caption" muted>
                  {formatNaira(g.savedKobo, { whole: true })} of {formatNaira(g.targetKobo, { whole: true })}
                </Txt>
                <Txt variant="caption" faint>
                  {g.targetDate ? `By ${formatDate(g.targetDate)}` : 'No deadline'}
                  {g.monthlyNeededKobo ? ` · ${formatNaira(g.monthlyNeededKobo, { whole: true })}/month` : ''}
                </Txt>
              </View>
            </Row>
          </Card>
        ))
      )}
      <AddButton title="New savings goal" href="/goals/new" />
    </Stack>
  );
}

function Bills() {
  const c = useColors();
  const router = useRouter();
  const { workspace } = useWorkspace();
  const today = todayIn(workspace?.timezone);
  const obligations = useObligations(workspace?.id ?? '');
  if (obligations.isPending) return <ListCardSkeleton />;
  if (obligations.isError) return <ErrorState error={obligations.error} onRetry={() => obligations.refetch()} />;
  const active = obligations.data.filter((o) => !o.cancelledAt);
  const cancelled = obligations.data.filter((o) => o.cancelledAt);
  const sorted = [...active].sort((a, b) => (a.nextDue?.dueOn ?? '9999').localeCompare(b.nextDue?.dueOn ?? '9999'));

  return (
    <Stack gap={space.sm}>
      {active.length === 0 ? (
        <Card>
          <Empty illustration="calendar"
            title="No bills or debts"
            body="Add rent, subscriptions, utilities and loans. Recording a bill doesn't touch your balance; paying it does."
          />
        </Card>
      ) : (
        <Card padded={false}>
          {sorted.map((o, i) => (
            <View key={o.id}>
              {i > 0 ? <Divider inset={66} /> : null}
              <ListItem
                icon={
                  <IconBadge tone={o.overdueCount ? 'expense' : 'neutral'}>
                    <CalendarClock size={18} color={o.overdueCount ? c.expense : c.primary} />
                  </IconBadge>
                }
                title={o.name}
                subtitle={[
                  obligationKindLabel[o.kind],
                  frequencyLabel[o.frequency],
                  o.nextDue ? relativeDay(o.nextDue.dueOn, today) : 'Nothing due',
                ].join(' · ')}
                onPress={() => router.push({ pathname: '/bills/[id]', params: { id: o.id } })}
                right={
                  <View style={{ alignItems: 'flex-end', gap: 3 }}>
                    <Money value={o.nextDue?.amountKobo ?? o.amountKobo} />
                    {o.nextDue ? <Badge label={occurrenceLabel[o.nextDue.status]} tone={occurrenceTone(o.nextDue.status)} /> : null}
                  </View>
                }
              />
            </View>
          ))}
        </Card>
      )}
      {cancelled.length ? (
        <Txt variant="caption" faint style={{ marginTop: space.sm }}>
          {cancelled.length} cancelled {cancelled.length === 1 ? 'item' : 'items'} hidden.
        </Txt>
      ) : null}
      <AddButton title="New bill, subscription or debt" href="/bills/new" />
    </Stack>
  );
}

function Income() {
  const c = useColors();
  const router = useRouter();
  const { workspace } = useWorkspace();
  const today = todayIn(workspace?.timezone);
  const expected = useExpectedPayments(workspace?.id ?? '');
  const [showSettled, setShowSettled] = useState(false);
  if (expected.isPending) return <IncomeSkeleton />;
  if (expected.isError) return <ErrorState error={expected.error} onRetry={() => expected.refetch()} />;
  const open = expected.data.items.filter((p) => p.status !== 'received' && p.status !== 'cancelled');
  const settled = expected.data.items.filter((p) => p.status === 'received' || p.status === 'cancelled');
  const shown = showSettled ? [...open, ...settled.slice().reverse()] : open;

  return (
    <Stack gap={space.sm}>
      <Card>
        <Txt variant="overline" muted>
          Still to receive
        </Txt>
        <Money value={expected.data.outstandingKobo} variant="title" />
        {expected.data.outstandingBySource.length > 1 ? (
          <Stack gap={4} style={{ marginTop: space.md }}>
            {expected.data.outstandingBySource.map((s) => (
              <Row key={s.incomeSourceId ?? 'none'} justify="space-between">
                <Txt variant="caption" muted>
                  {s.sourceName ?? 'No source'}
                </Txt>
                <Txt variant="caption">{formatNaira(s.outstandingKobo, { whole: true })}</Txt>
              </Row>
            ))}
          </Stack>
        ) : null}
      </Card>
      {shown.length === 0 ? (
        <Card>
          <Empty illustration="inbox"
            title="Nothing expected"
            body="Track invoices and payments you're waiting for, then mark them received when the money lands."
          />
        </Card>
      ) : (
        <Card padded={false}>
          {shown.map((p, i) => (
            <View key={p.id}>
              {i > 0 ? <Divider /> : null}
              <ListItem
                title={p.description}
                subtitle={[p.sourceName, p.status === 'received' ? 'Received' : relativeDay(p.dueOn, today)].filter(Boolean).join(' · ')}
                onPress={() => router.push({ pathname: '/income/[id]', params: { id: p.id } })}
                right={
                  <View style={{ alignItems: 'flex-end', gap: 3 }}>
                    <Money value={p.status === 'received' ? p.amountKobo : p.outstandingKobo} />
                    <Badge label={paymentLabel[p.status]} tone={paymentTone(p.status)} />
                  </View>
                }
              />
            </View>
          ))}
        </Card>
      )}
      {settled.length ? (
        <Pressable onPress={() => setShowSettled((s) => !s)} style={{ alignSelf: 'center', padding: space.sm }}>
          <Txt variant="label" color={c.primary}>
            {showSettled ? 'Hide received and cancelled' : `Show ${settled.length} received or cancelled`}
          </Txt>
        </Pressable>
      ) : null}
      <AddButton title="Expect a payment" href="/income/new" />
    </Stack>
  );
}
