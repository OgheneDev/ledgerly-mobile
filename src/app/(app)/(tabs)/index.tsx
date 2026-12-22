import { useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarClock,
  HandCoins,
  Plus,
  ReceiptText,
  type LucideIcon,
} from 'lucide-react-native';
import { Fab } from '../../../components/fab';
import { Pressable, ScrollView, View } from 'react-native';
import { IncomeExpenseChart, SpendingBar } from '../../../components/charts';
import { AccountIcon, accountColor, useSwatch } from '../../../components/labels';
import { categoryColors, type CategoryColor } from '../../../lib/category-style';
import { TransactionRow } from '../../../components/transaction-row';
import { WorkspaceHeader } from '../../../components/workspace-header';
import {
  Badge,
  Card,
  Divider,
  Empty,
  ErrorState,
  IconBadge,
  ListItem,
  Money,
  PressScale,
  ProgressBar,
  ProgressRing,
  Row,
  Screen,
  SectionHeader,
  Skeleton,
  SkeletonList,
  Stack,
  Txt,
} from '../../../components/ui';
import { formatMonth, relativeDay, startOfMonth, todayIn } from '../../../lib/dates';
import { formatNaira, ratio, toBig } from '../../../lib/money';
import { useBreakdown, useDashboard } from '../../../lib/queries';
import { elevation, radius, space, useColors, useTheme } from '../../../lib/theme';
import type { Dashboard } from '../../../lib/types';
import { useWorkspace, useWorkspaceId } from '../../../lib/workspace';

export default function Overview() {
  const { colors: c, isDark } = useTheme();
  const router = useRouter();
  const workspaceId = useWorkspaceId();
  const { canEdit, workspace } = useWorkspace();
  const dashboard = useDashboard(workspaceId);
  const today = todayIn(workspace?.timezone);
  const spending = useBreakdown(workspaceId, startOfMonth(today), today, 'expense');

  if (dashboard.isPending) return <OverviewSkeleton />;
  if (dashboard.isError) {
    return (
      <Screen safeTop>
        <WorkspaceHeader />
        <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />
      </Screen>
    );
  }
  const d = dashboard.data;
  const net = toBig(d.month.netKobo);
  const accountName = (id: string) => d.accounts.find((a) => a.id === id)?.name;

  return (
    <View style={{ flex: 1 }}>
      <Screen safeTop refreshing={dashboard.isRefetching} onRefresh={() => dashboard.refetch()}>
        <WorkspaceHeader />

        {/* Financial position: the yellow hero card, with the icon's ledger lines as decoration */}
        {/* Shadow on the outer view, clip on the inner: iOS drops the shadow of a view that clips. */}
        <View style={{ backgroundColor: c.hero, borderRadius: radius.xl, ...elevation(isDark, 2) }}>
          <View style={{ borderRadius: radius.xl, padding: space.xl - 4, overflow: 'hidden' }}>
            <View pointerEvents="none" style={{ position: 'absolute', right: -12, top: 16, gap: 6, alignItems: 'flex-end' }}>
              <View style={{ width: 44, height: 14, borderRadius: 7, backgroundColor: categoryColors.teal.base }} />
              <View style={{ width: 68, height: 14, borderRadius: 7, backgroundColor: categoryColors.coral.base }} />
            </View>
            <Txt variant="overline" color={c.onHero} style={{ opacity: 0.75 }}>
              Total balance
            </Txt>
            <Money value={d.totalBalanceKobo} variant="display" style={{ color: c.onHero, marginTop: 6 }} />
            <Txt variant="caption" color={c.onHero} style={{ opacity: 0.75, marginTop: 2 }}>
              Across {d.accounts.length} {d.accounts.length === 1 ? 'account' : 'accounts'}
            </Txt>
            <Row style={{ marginTop: space.lg, backgroundColor: 'rgba(26,26,46,0.08)', borderRadius: radius.lg, padding: space.md }} gap={space.md}>
              <MonthStat label={`${formatMonth(d.month.from)} income`} value={formatNaira(d.month.incomeKobo, { whole: true })} />
              <MonthStat label={`${formatMonth(d.month.from)} spent`} value={formatNaira(d.month.expenseKobo, { whole: true })} />
              <MonthStat
                label="Net"
                value={formatNaira(d.month.netKobo, { whole: true, sign: true })}
                color={net >= 0n ? c.heroPositive : c.heroNegative}
              />
            </Row>
          </View>
        </View>

        {canEdit ? (
          <Row style={{ marginTop: space.lg }} justify="space-between">
            <QuickAction label="Income" color="teal" icon={ArrowDownLeft} onPress={() => router.push({ pathname: '/transaction/new', params: { kind: 'income' } })} />
            <QuickAction label="Expense" color="coral" icon={ArrowUpRight} onPress={() => router.push({ pathname: '/transaction/new', params: { kind: 'expense' } })} />
            <QuickAction label="Transfer" color="sky" icon={ArrowLeftRight} onPress={() => router.push({ pathname: '/transaction/new', params: { kind: 'transfer' } })} />
            <QuickAction label="Bill" color="violet" icon={ReceiptText} onPress={() => router.push('/bills/new')} />
          </Row>
        ) : null}

        {spending.data && spending.data.categories.length ? (
          <Card onPress={() => router.push('/insights')} style={{ marginTop: space.lg, borderRadius: radius.xl - 4 }}>
            <Row justify="space-between" style={{ marginBottom: space.md }}>
              <Txt variant="heading" style={{ fontSize: 15 }}>
                Spending this month
              </Txt>
              <Money value={spending.data.totalKobo} variant="caption" whole style={{ color: c.textMuted }} />
            </Row>
            <SpendingBar rows={spending.data.categories} />
          </Card>
        ) : null}

        {toBig(d.outstandingPaymentsKobo) > 0n ? (
          <Card onPress={() => router.push({ pathname: '/plan', params: { tab: 'income' } })} style={{ marginTop: space.md }}>
            <Row gap={space.md}>
              <IconBadge tone="accent">
                <HandCoins size={18} color={c.text} />
              </IconBadge>
              <View style={{ flex: 1 }}>
                <Txt variant="label">Payments you’re expecting</Txt>
                <Txt variant="caption" muted>
                  Still to come from clients and other sources
                </Txt>
              </View>
              <Money value={d.outstandingPaymentsKobo} whole />
            </Row>
          </Card>
        ) : null}

        <SectionHeader title="Cash flow" action="Insights" onAction={() => router.push('/insights')} />
        <Card>
          <IncomeExpenseChart periods={d.cashFlow} />
        </Card>

        <SectionHeader title="Accounts" action="See all" onAction={() => router.push('/accounts')} />
        {d.accounts.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }} style={{ marginHorizontal: -space.lg }}>
            <View style={{ width: space.lg - space.md }} />
            {d.accounts.map((a) => (
              <AccountCard key={a.id} account={a} onPress={() => router.push({ pathname: '/accounts/[id]', params: { id: a.id } })} />
            ))}
            {canEdit ? (
              <Pressable
                onPress={() => router.push('/accounts/new')}
                style={{
                  width: 120,
                  borderRadius: radius.lg,
                  borderWidth: 1,
                  borderStyle: 'dashed',
                  borderColor: c.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Plus size={20} color={c.textMuted} />
                <Txt variant="caption" muted>
                  Add account
                </Txt>
              </Pressable>
            ) : null}
            <View style={{ width: space.lg - space.md }} />
          </ScrollView>
        ) : (
          <Card>
            <Empty illustration="wallet" title="No accounts yet" body="Add the accounts you use to see your balance here." action={canEdit ? 'Add account' : undefined} onAction={() => router.push('/accounts/new')} />
          </Card>
        )}

        {d.budgets.some((b) => b.performance) ? (
          <>
            <SectionHeader title="Budgets" action="All budgets" onAction={() => router.push({ pathname: '/plan', params: { tab: 'budgets' } })} />
            <Card padded={false}>
              {d.budgets
                .filter((b) => b.performance)
                .slice(0, 3)
                .map((b, i) => {
                  const p = b.performance!;
                  const over = toBig(p.total.remainingKobo) < 0n;
                  return (
                    <View key={b.id}>
                      {i > 0 ? <Divider inset={space.lg} /> : null}
                      <Pressable onPress={() => router.push({ pathname: '/budgets/[id]', params: { id: b.id } })} style={{ padding: space.lg, gap: 8 }}>
                        <Row justify="space-between">
                          <Txt variant="label">{b.name}</Txt>
                          <Txt variant="caption" muted>
                            {over ? 'Over by ' : ''}
                            {formatNaira(over ? -toBig(p.total.remainingKobo) : p.total.remainingKobo, { whole: true })}
                            {over ? '' : ' left'}
                          </Txt>
                        </Row>
                        <ProgressBar
                          value={ratio(p.total.spentKobo, p.total.availableKobo)}
                          tone={over ? 'danger' : p.total.percentUsed >= b.alertPercent ? 'warning' : 'primary'}
                        />
                        <Txt variant="caption" faint>
                          {formatNaira(p.total.spentKobo, { whole: true })} of {formatNaira(p.total.availableKobo, { whole: true })} · {p.daysLeft} days left
                        </Txt>
                      </Pressable>
                    </View>
                  );
                })}
            </Card>
          </>
        ) : null}

        {d.upcomingObligations.length ? (
          <>
            <SectionHeader title="Coming up" action="Bills" onAction={() => router.push({ pathname: '/plan', params: { tab: 'bills' } })} />
            <Card padded={false}>
              {d.upcomingObligations.slice(0, 4).map((o, i) => (
                <View key={o.id}>
                  {i > 0 ? <Divider inset={66} /> : null}
                  <ListItem
                    icon={
                      <IconBadge tone={o.status === 'overdue' ? 'expense' : 'neutral'}>
                        <CalendarClock size={18} color={o.status === 'overdue' ? c.expense : c.primary} />
                      </IconBadge>
                    }
                    title={o.name}
                    subtitle={relativeDay(o.dueOn, d.date)}
                    onPress={() => router.push({ pathname: '/bills/[id]', params: { id: o.obligationId } })}
                    right={
                      <View style={{ alignItems: 'flex-end', gap: 3 }}>
                        <Money value={toBig(o.amountKobo) - toBig(o.paidKobo)} />
                        {o.status === 'overdue' ? <Badge label="Overdue" tone="danger" /> : null}
                      </View>
                    }
                  />
                </View>
              ))}
            </Card>
          </>
        ) : null}

        {d.savingsGoals.length ? (
          <>
            <SectionHeader title="Savings goals" action="All goals" onAction={() => router.push({ pathname: '/plan', params: { tab: 'goals' } })} />
            <Stack gap={space.sm}>
              {d.savingsGoals.slice(0, 3).map((g) => (
                <Card key={g.id} onPress={() => router.push({ pathname: '/goals/[id]', params: { id: g.id } })}>
                  <Row gap={space.lg}>
                    <ProgressRing value={ratio(g.savedKobo, g.targetKobo)} size={56}>
                      <Txt variant="caption" weight="bold">
                        {g.percentSaved}%
                      </Txt>
                    </ProgressRing>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt variant="label" numberOfLines={1}>
                        {g.name}
                      </Txt>
                      <Txt variant="caption" muted>
                        {formatNaira(g.savedKobo, { whole: true })} of {formatNaira(g.targetKobo, { whole: true })}
                      </Txt>
                    </View>
                  </Row>
                </Card>
              ))}
            </Stack>
          </>
        ) : null}

        <SectionHeader title="Recent activity" action="See all" onAction={() => router.push('/transactions')} />
        <Card padded={false}>
          {d.recentTransactions.length ? (
            d.recentTransactions.map((t, i) => (
              <View key={t.id}>
                {i > 0 ? <Divider inset={66} /> : null}
                <TransactionRow t={t} accountName={accountName} />
              </View>
            ))
          ) : (
            <Empty illustration="receipt" title="Nothing recorded yet" body="Add income or an expense to start tracking." />
          )}
        </Card>
        <View style={{ height: 64 }} />
      </Screen>
      {canEdit ? <Fab onPress={() => router.push('/transaction/new')} /> : null}
    </View>
  );
}

function MonthStat({ label, value, color }: { label: string; value: string; color?: string }) {
  const c = useColors();
  return (
    <View style={{ flex: 1 }}>
      <Txt variant="caption" color={c.onHero} style={{ opacity: 0.7 }} numberOfLines={1}>
        {label}
      </Txt>
      <Txt variant="label" weight={color ? 'bold' : 'semibold'} color={color ?? c.onHero} numberOfLines={1}>
        {value}
      </Txt>
    </View>
  );
}

function QuickAction({ label, color, icon: Icon, onPress }: { label: string; color: CategoryColor; icon: LucideIcon; onPress: () => void }) {
  const c = useColors();
  const s = useSwatch(color);
  return (
    <PressScale onPress={onPress} accessibilityLabel={`Add ${label.toLowerCase()}`} scaleTo={0.92} style={{ alignItems: 'center', gap: 6, width: 72 }}>
      <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: s.soft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={22} color={s.fg} strokeWidth={2.2} />
      </View>
      <Txt variant="caption" weight="medium" color={c.textMuted}>
        {label}
      </Txt>
    </PressScale>
  );
}

/** An account as a small card tinted by its type, like the cards in a wallet. */
function AccountCard({ account: a, onPress }: { account: Dashboard['accounts'][number]; onPress: () => void }) {
  const { colors: c, isDark } = useTheme();
  const s = useSwatch(accountColor[a.accountType]);
  return (
    <PressScale
      onPress={onPress}
      accessibilityLabel={`${a.name}, ${formatNaira(a.balanceKobo)}`}
      style={{ width: 168, borderRadius: radius.lg + 2, padding: space.lg, backgroundColor: s.soft, overflow: 'hidden' }}
    >
      <View pointerEvents="none" style={{ position: 'absolute', right: -18, top: -18, width: 72, height: 72, borderRadius: 36, backgroundColor: s.base, opacity: isDark ? 0.18 : 0.22 }} />
      <AccountIcon type={a.accountType} plain />
      <Txt variant="label" numberOfLines={1} style={{ marginTop: space.md }} color={c.textMuted}>
        {a.name}
      </Txt>
      <Money value={a.balanceKobo} tone="auto" variant="heading" />
    </PressScale>
  );
}

/** Shown while the Overview loads, in the shape of the page. */
function OverviewSkeleton() {
  const c = useColors();
  return (
    <Screen safeTop>
      <Row gap={space.md} style={{ marginBottom: space.lg }}>
        <Skeleton width={40} height={40} round={20} />
        <View style={{ flex: 1, gap: 6 }}>
          <Skeleton width={90} height={11} />
          <Skeleton width={130} height={15} />
        </View>
      </Row>
      <View style={{ height: 196, borderRadius: radius.xl, backgroundColor: c.accentSoft }} />
      <Row justify="space-between" style={{ marginTop: space.lg }}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={{ width: 72, alignItems: 'center', gap: 8 }}>
            <Skeleton width={52} height={52} round={18} />
            <Skeleton width={44} height={10} />
          </View>
        ))}
      </Row>
      <Skeleton height={104} round={radius.xl - 4} style={{ marginTop: space.lg }} />
      <Skeleton width={120} height={16} style={{ marginTop: space.xl }} />
      <Card padded={false} style={{ marginTop: space.sm }}>
        <SkeletonList rows={4} />
      </Card>
    </Screen>
  );
}
