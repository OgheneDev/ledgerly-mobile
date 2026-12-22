import { Trash } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { formatNaira, maskNaira, parseNaira, toInput } from '../lib/money';
import { useAccounts, useBudgets, useGoals } from '../lib/queries';
import type { AllocationTarget, TemplateItem } from '../lib/types';
import { space, useColors } from '../lib/theme';
import { Button, Card, Field, MoneyField, Row, Segmented, SelectField, Stack, Txt } from './ui';

export type TargetType = 'none' | 'account' | 'goal' | 'budget';
export type AllocationLine = {
  key: number;
  name: string;
  method: 'percent' | 'fixed';
  /** Naira for fixed, percent (up to two decimals) for percent. */
  value: string;
  targetType: TargetType;
  targetId: string;
};

export const newLine = (method: 'percent' | 'fixed' = 'percent'): AllocationLine => ({
  key: Date.now() + Math.random(),
  name: '',
  method,
  value: '',
  targetType: 'none',
  targetId: '',
});

export function lineFromTarget(t: AllocationTarget): Pick<AllocationLine, 'targetType' | 'targetId'> {
  if (t.accountId) return { targetType: 'account', targetId: t.accountId };
  if (t.goalId) return { targetType: 'goal', targetId: t.goalId };
  if (t.budgetId) return { targetType: 'budget', targetId: t.budgetId };
  return { targetType: 'none', targetId: '' };
}

export function lineFromTemplateItem(item: TemplateItem): AllocationLine {
  const percent = item.method === 'percent';
  return {
    key: Date.now() + Math.random(),
    name: item.name,
    method: item.method,
    // Basis points and kobo both have two decimal places, so the same formatting works.
    value: percent ? toInput(item.basisPoints ?? 0) : maskNaira(toInput(item.amountKobo ?? 0)),
    ...lineFromTarget(item),
  };
}

const targetOf = (l: AllocationLine): AllocationTarget =>
  l.targetType === 'none' || !l.targetId ? {} : { [`${l.targetType}Id`]: l.targetId };

/** Parses the lines into API items. Percent lines become basis points: "25.5" is 2550. */
export function buildLines(lines: AllocationLine[], percentAllowed: boolean) {
  const items: Record<string, unknown>[] = [];
  let percentTotal = 0;
  let fixedTotal = 0;
  for (const l of lines) {
    const value = parseNaira(l.value);
    if (!l.name.trim()) return { error: 'Name every line', items: null, percentTotal, fixedTotal };
    if (value === null) return { error: `Enter a ${l.method === 'percent' ? 'percentage' : 'amount'} for ${l.name.trim()}`, items: null, percentTotal, fixedTotal };
    if (l.targetType !== 'none' && !l.targetId) return { error: `Choose where ${l.name.trim()} goes, or pick "Nothing"`, items: null, percentTotal, fixedTotal };
    if (l.method === 'percent' && percentAllowed) {
      if (value > 10_000) return { error: 'A percentage cannot be over 100', items: null, percentTotal, fixedTotal };
      percentTotal += value;
      items.push({ name: l.name.trim(), method: 'percent', basisPoints: value, ...targetOf(l) });
    } else {
      fixedTotal += value;
      items.push(percentAllowed ? { name: l.name.trim(), method: 'fixed', amountKobo: value, ...targetOf(l) } : { name: l.name.trim(), amountKobo: value, ...targetOf(l) });
    }
  }
  if (!items.length) return { error: 'Add at least one line', items: null, percentTotal, fixedTotal };
  if (percentTotal > 10_000) return { error: 'The percentages add up to more than 100%', items: null, percentTotal, fixedTotal };
  return { error: undefined, items, percentTotal, fixedTotal };
}

export function AllocationLines({
  workspaceId,
  lines,
  onChange,
  allowPercent,
  incomeKobo,
}: {
  workspaceId: string;
  lines: AllocationLine[];
  onChange: (lines: AllocationLine[]) => void;
  allowPercent: boolean;
  incomeKobo?: number;
}) {
  const c = useColors();
  const accounts = useAccounts(workspaceId);
  const goals = useGoals(workspaceId);
  const budgets = useBudgets(workspaceId);
  const options = useMemo(
    () => ({
      account: (accounts.data?.accounts ?? []).map((a) => ({ value: a.id, label: a.name })),
      goal: (goals.data ?? []).filter((g) => g.status === 'active').map((g) => ({ value: g.id, label: g.name })),
      budget: (budgets.data ?? []).map((b) => ({ value: b.id, label: b.name })),
    }),
    [accounts.data, goals.data, budgets.data],
  );
  const update = (key: number, patch: Partial<AllocationLine>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const summary = buildLines(lines, allowPercent);

  return (
    <Stack gap={space.sm}>
      {lines.map((l) => (
        <Card key={l.key} style={{ padding: space.md }}>
          <Stack gap={space.sm}>
            <Row align="flex-end">
              <View style={{ flex: 1 }}>
                <Field label="Name" value={l.name} onChangeText={(v) => update(l.key, { name: v })} placeholder="e.g. Tax, Savings, Spending" />
              </View>
              {lines.length > 1 ? (
                <Pressable onPress={() => onChange(lines.filter((x) => x.key !== l.key))} hitSlop={10} accessibilityLabel="Remove line" style={{ padding: 12 }}>
                  <Trash size={18} color={c.danger} />
                </Pressable>
              ) : null}
            </Row>
            {allowPercent ? (
              <Segmented
                value={l.method}
                onChange={(m) => update(l.key, { method: m, value: '' })}
                options={[
                  { value: 'percent', label: 'Percent' },
                  { value: 'fixed', label: 'Fixed amount' },
                ]}
              />
            ) : null}
            {allowPercent && l.method === 'percent' ? (
              <Field
                label="Percent of the income"
                value={l.value}
                onChangeText={(v) => update(l.key, { value: v.replace(/[^\d.]/g, '').replace(/^(\d*\.\d{0,2}).*$/, '$1') })}
                keyboardType="decimal-pad"
                placeholder="e.g. 20"
                right={<Txt muted>%</Txt>}
              />
            ) : (
              <MoneyField label="Amount" value={l.value} onChangeText={(v) => update(l.key, { value: v })} />
            )}
            <Segmented<TargetType>
              value={l.targetType}
              onChange={(t) => update(l.key, { targetType: t, targetId: '' })}
              options={[
                { value: 'none', label: 'Nothing' },
                { value: 'account', label: 'Account' },
                { value: 'goal', label: 'Goal' },
                { value: 'budget', label: 'Budget' },
              ]}
            />
            {l.targetType !== 'none' ? (
              <SelectField
                label={l.targetType === 'account' ? 'Move it to' : l.targetType === 'goal' ? 'Savings goal' : 'Budget'}
                value={l.targetId}
                options={options[l.targetType]}
                onChange={(v) => update(l.key, { targetId: v })}
                hint={l.targetType === 'account' ? 'You can move the money there in one tap once the plan is saved.' : undefined}
              />
            ) : null}
          </Stack>
        </Card>
      ))}
      <Row justify="space-between">
        <Button title="Add line" variant="ghost" size="sm" onPress={() => onChange([...lines, newLine(allowPercent ? 'percent' : 'fixed')])} disabled={lines.length >= 30} />
        <Txt variant="caption" muted>
          {allowPercent && summary.percentTotal ? `${toInput(summary.percentTotal)}%` : ''}
          {allowPercent && summary.percentTotal && summary.fixedTotal ? ' + ' : ''}
          {summary.fixedTotal ? formatNaira(summary.fixedTotal) : ''}
          {incomeKobo !== undefined ? ` of ${formatNaira(incomeKobo)}` : ''}
        </Txt>
      </Row>
    </Stack>
  );
}
