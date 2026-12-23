import { ArrowDownLeft, ArrowUpRight, PiggyBank, Scale, type LucideIcon } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { useState } from 'react';
import { CategoryBars, DonutChart, IncomeExpenseChart, NetTrendChart } from '../../../components/charts';
import { useSwatch } from '../../../components/labels';
import { BarsSkeleton, BreakdownSkeleton, RowsSkeleton, SummarySkeleton } from '../../../components/skeletons';
import { WorkspaceHeader } from '../../../components/workspace-header';
import { Card, Chip, DetailRow, Divider, Empty, ErrorState, Money, Row, Screen, SectionHeader, Segmented, Skeleton, Stack, Txt } from '../../../components/ui';
import type { CategoryColor } from '../../../lib/category-style';
import { addDays, addMonths, formatDate, startOfMonth, startOfYear, todayIn } from '../../../lib/dates';
import { formatNaira, toBig } from '../../../lib/money';
import { useBreakdown, useIncomeExpense, useNetWorth } from '../../../lib/queries';
import { radius, space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

type Range = 'month' | 'last' | 'quarter' | 'half' | 'year';

function rangeFor(range: Range, today: string): { from: string; to: string; label: string } {
  const month = startOfMonth(today);
  switch (range) {
    case 'month':
      return { from: month, to: today, label: 'This month' };
    case 'last': {
      const from = addMonths(month, -1);
      return { from, to: addDays(month, -1), label: 'Last month' };
    }
    case 'quarter':
      return { from: addMonths(month, -2), to: today, label: 'Last 3 months' };
    case 'half':
      return { from: addMonths(month, -5), to: today, label: 'Last 6 months' };
    case 'year':
      return { from: startOfYear(today), to: today, label: 'This year' };
  }
}

export default function Insights() {
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const [range, setRange] = useState<Range>('half');
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const r = rangeFor(range, today);

  const flow = useIncomeExpense(workspaceId, r.from, r.to, 'month');
  const breakdown = useBreakdown(workspaceId, r.from, r.to, kind);
  const worth = useNetWorth(workspaceId);

  const savingsRate = flow.data && toBig(flow.data.incomeKobo) > 0n
    ? Number((toBig(flow.data.netKobo) * 100n) / toBig(flow.data.incomeKobo))
    : null;

  return (
    <Screen
      safeTop
      onRefresh={() => Promise.all([flow.refetch(), breakdown.refetch(), worth.refetch()])}
    >
      <WorkspaceHeader title="Insights" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg }}>
        <Row style={{ paddingHorizontal: space.lg }}>
          {(['month', 'last', 'quarter', 'half', 'year'] as Range[]).map((key) => (
            <Chip key={key} label={rangeFor(key, today).label} selected={range === key} onPress={() => setRange(key)} />
          ))}
        </Row>
      </ScrollView>
      <Txt variant="caption" faint style={{ marginTop: space.sm }}>
        {formatDate(r.from)} – {formatDate(r.to)} · posted transactions only
      </Txt>

      <SectionHeader title="Income and spending" />
      {flow.isError ? (
        <ErrorState error={flow.error} onRetry={() => flow.refetch()} />
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <StatTile label="Came in" value={flow.data?.incomeKobo} color="teal" icon={ArrowDownLeft} />
            <StatTile label="Went out" value={flow.data?.expenseKobo} color="coral" icon={ArrowUpRight} />
            <StatTile label="Left over" value={flow.data?.netKobo} color="sun" icon={Scale} sign />
            <StatTile
              label="Kept"
              text={flow.isPending ? undefined : savingsRate === null ? '–' : `${savingsRate}%`}
              color="sky"
              icon={PiggyBank}
              caption={flow.isPending ? 'of what came in' : savingsRate === null ? 'No income yet' : savingsRate >= 0 ? 'of what came in' : 'more spent than earned'}
            />
          </View>
          {flow.isPending && range !== 'month' && range !== 'last' ? (
            <Card style={{ marginTop: space.md }}>
              <BarsSkeleton />
            </Card>
          ) : null}
          {flow.data && flow.data.periods.length > 1 ? (
            <>
              <Card style={{ marginTop: space.md }}>
                <IncomeExpenseChart periods={flow.data.periods} />
              </Card>
              <SectionHeader title="Left over each month" />
              <Card>
                <NetTrendChart periods={flow.data.periods} />
              </Card>
            </>
          ) : null}
        </>
      )}

      <SectionHeader title="Where it went" />
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: 'expense', label: 'Spending' },
          { value: 'income', label: 'Income' },
        ]}
      />
      <Card style={{ marginTop: space.md }}>
        {breakdown.isError ? (
          <ErrorState error={breakdown.error} onRetry={() => breakdown.refetch()} />
        ) : breakdown.isPending ? (
          <BreakdownSkeleton />
        ) : breakdown.data.categories.length ? (
          <Stack gap={space.lg}>
            <DonutChart rows={breakdown.data.categories} totalKobo={breakdown.data.totalKobo} label={kind === 'expense' ? 'Spent' : 'Received'} />
            <Divider />
            <CategoryBars rows={breakdown.data.categories} />
          </Stack>
        ) : (
          <Empty illustration="chart" title={kind === 'expense' ? 'No spending in this period' : 'No income in this period'} />
        )}
      </Card>

      <SectionHeader title="Net worth" />
      {worth.isError ? (
        <ErrorState error={worth.error} onRetry={() => worth.refetch()} />
      ) : worth.isPending ? (
        <Stack gap={space.md}>
          <SummarySkeleton />
          <RowsSkeleton />
        </Stack>
      ) : (
        <Card>
          <Money value={worth.data.netWorthKobo} variant="title" tone="auto" />
          <Txt variant="caption" faint>
            As of {formatDate(worth.data.date)}
          </Txt>
          <View style={{ marginTop: space.md }}>
            <DetailRow label="Money in accounts">
              <Money value={worth.data.assetsKobo} />
            </DetailRow>
            <Divider />
            <DetailRow label="Overdrawn accounts">
              <Money value={worth.data.overdrawnKobo} />
            </DetailRow>
            <Divider />
            <DetailRow label="Debts still owed">
              <Money value={worth.data.debtsKobo} />
            </DetailRow>
          </View>
        </Card>
      )}
    </Screen>
  );
}

/** A coloured summary tile: an icon, a label and an amount (or a short text). Two per row. */
function StatTile({
  label,
  value,
  text,
  caption,
  color,
  icon: Icon,
  sign,
}: {
  label: string;
  value?: string;
  text?: string;
  caption?: string;
  color: CategoryColor;
  icon: LucideIcon;
  sign?: boolean;
}) {
  const c = useColors();
  const s = useSwatch(color);
  const loading = value === undefined && text === undefined;
  return (
    <View style={{ flexBasis: '47%', flexGrow: 1, backgroundColor: s.soft, borderRadius: radius.lg + 2, padding: space.lg, gap: 4 }}>
      <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}>
        <Icon size={16} color={s.fg} strokeWidth={2.4} />
      </View>
      <Txt variant="caption" color={c.textMuted}>
        {label}
      </Txt>
      {loading ? (
        <Skeleton width="70%" height={18} />
      ) : (
        <Txt variant="heading" weight="bold" numberOfLines={1} style={{ fontSize: 17 }}>
          {text ?? formatNaira(value, { whole: true, sign })}
        </Txt>
      )}
      {caption ? (
        <Txt variant="caption" faint numberOfLines={1}>
          {caption}
        </Txt>
      ) : null}
    </View>
  );
}
