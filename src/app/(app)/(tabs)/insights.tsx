import { ScrollView, View } from 'react-native';
import { useState } from 'react';
import { CategoryBars, IncomeExpenseChart } from '../../../components/charts';
import { WorkspaceHeader } from '../../../components/workspace-header';
import { Card, Chip, DetailRow, Divider, Empty, ErrorState, Money, Row, Screen, SectionHeader, Segmented, Stack, Txt } from '../../../components/ui';
import { addDays, addMonths, formatDate, startOfMonth, startOfYear, todayIn } from '../../../lib/dates';
import { toBig } from '../../../lib/money';
import { useBreakdown, useIncomeExpense, useNetWorth } from '../../../lib/queries';
import { space, useColors } from '../../../lib/theme';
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
  const c = useColors();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const [range, setRange] = useState<Range>('half');
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const r = rangeFor(range, today);

  const flow = useIncomeExpense(workspaceId, r.from, r.to, 'month');
  const breakdown = useBreakdown(workspaceId, r.from, r.to, kind);
  const worth = useNetWorth(workspaceId);
  const refreshing = flow.isRefetching || breakdown.isRefetching || worth.isRefetching;

  const savingsRate = flow.data && toBig(flow.data.incomeKobo) > 0n
    ? Number((toBig(flow.data.netKobo) * 100n) / toBig(flow.data.incomeKobo))
    : null;

  return (
    <Screen
      safeTop
      refreshing={refreshing}
      onRefresh={() => {
        void flow.refetch();
        void breakdown.refetch();
        void worth.refetch();
      }}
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
        <Card>
          <Row gap={space.md}>
            <Stat label="Income" value={flow.data?.incomeKobo} color={c.income} />
            <Stat label="Spent" value={flow.data?.expenseKobo} />
            <Stat label="Net" value={flow.data?.netKobo} tone />
          </Row>
          {savingsRate !== null ? (
            <Txt variant="caption" muted style={{ marginTop: space.sm }}>
              {savingsRate >= 0 ? `You kept ${savingsRate}% of what came in.` : `You spent ${-savingsRate}% more than came in.`}
            </Txt>
          ) : null}
          {flow.data && flow.data.periods.length > 1 ? (
            <View style={{ marginTop: space.lg }}>
              <IncomeExpenseChart periods={flow.data.periods} />
            </View>
          ) : null}
        </Card>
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
        ) : breakdown.data && breakdown.data.categories.length ? (
          <Stack>
            <Row justify="space-between">
              <Txt muted>Total</Txt>
              <Money value={breakdown.data.totalKobo} />
            </Row>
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
      ) : (
        <Card>
          <Money value={worth.data?.netWorthKobo ?? '0'} variant="title" tone="auto" />
          <Txt variant="caption" faint>
            As of {formatDate(worth.data?.date ?? today)}
          </Txt>
          <View style={{ marginTop: space.md }}>
            <DetailRow label="Money in accounts">
              <Money value={worth.data?.assetsKobo} />
            </DetailRow>
            <Divider />
            <DetailRow label="Overdrawn accounts">
              <Money value={worth.data?.overdrawnKobo} />
            </DetailRow>
            <Divider />
            <DetailRow label="Debts still owed">
              <Money value={worth.data?.debtsKobo} />
            </DetailRow>
          </View>
        </Card>
      )}
    </Screen>
  );
}

function Stat({ label, value, color, tone }: { label: string; value?: string; color?: string; tone?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Txt variant="caption" muted>
        {label}
      </Txt>
      {value === undefined ? (
        <Txt variant="label" faint>
          …
        </Txt>
      ) : (
        <Money value={value} whole tone={tone ? 'auto' : undefined} style={color ? { color } : undefined} />
      )}
    </View>
  );
}
