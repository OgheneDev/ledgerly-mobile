import { useRouter } from 'expo-router';
import { Trash } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Chip, DateField, ErrorBanner, Field, MoneyField, Row, Screen, SectionHeader, Segmented, SelectField, Stack, ToggleRow, Txt } from '../../../components/ui';
import { ApiError } from '../../../lib/api';
import { isIsoDate, startOfMonth, todayIn } from '../../../lib/dates';
import { formatNaira, parseNaira } from '../../../lib/money';
import { useCategories, useWrite, wsPath } from '../../../lib/queries';
import type { BudgetPeriod } from '../../../lib/types';
import { space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

type Line = { key: number; categoryId: string; amount: string };

export default function NewBudget() {
  const c = useColors();
  const router = useRouter();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const categories = useCategories(workspaceId, 'expense');
  const write = useWrite();

  const [name, setName] = useState('');
  const [period, setPeriod] = useState<BudgetPeriod>('monthly');
  const [startsOn, setStartsOn] = useState(startOfMonth(today));
  const [endsOn, setEndsOn] = useState('');
  const [total, setTotal] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [rollover, setRollover] = useState(false);
  const [alertPercent, setAlertPercent] = useState(80);
  const [touched, setTouched] = useState(false);

  const options = useMemo(() => (categories.data ?? []).map((x) => ({ value: x.id, label: x.name })), [categories.data]);
  const totalKobo = parseNaira(total);
  const lineKobo = lines.map((l) => parseNaira(l.amount));
  const lineSum = lineKobo.reduce<number>((s, v) => s + (v ?? 0), 0);

  const errors = {
    name: !name.trim() ? 'Name the budget' : undefined,
    total: totalKobo === null ? 'Enter the most you want to spend' : undefined,
    startsOn: !isIsoDate(startsOn) ? 'Use the format YYYY-MM-DD' : undefined,
    endsOn:
      period === 'custom' && !isIsoDate(endsOn)
        ? 'A custom budget needs an end date'
        : endsOn && endsOn < startsOn
          ? 'The end date is before the start date'
          : undefined,
    lines: lines.some((l, i) => !l.categoryId || lineKobo[i] === null) ? 'Choose a category and amount for each limit' : undefined,
  };
  const valid = !Object.values(errors).some(Boolean);
  const fromApi = (f: string) => (write.error instanceof ApiError ? write.error.field(f) : undefined);

  async function submit() {
    setTouched(true);
    if (!valid || totalKobo === null) return;
    try {
      await write.mutateAsync({
        path: wsPath(workspaceId, '/budgets'),
        body: {
          name: name.trim(),
          period,
          startsOn,
          endsOn: endsOn || undefined,
          totalLimitKobo: totalKobo,
          categories: lines.map((l, i) => ({ categoryId: l.categoryId, limitKobo: lineKobo[i] })),
          rollover,
          alertPercent,
        },
      });
      router.back();
    } catch {
      // shown in the banner
    }
  }

  return (
    <Screen footer={<Button title="Create budget" onPress={submit} loading={write.isPending} />}>
      <Stack gap={space.lg}>
        <ErrorBanner error={write.error} />
        <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Monthly spending" error={(touched && errors.name) || fromApi('name')} />
        <View style={{ gap: 6 }}>
          <Txt variant="label" muted>
            Period
          </Txt>
          <Segmented<BudgetPeriod>
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
              { value: 'custom', label: 'Custom' },
            ]}
          />
        </View>
        <DateField
          label="Starts on"
          value={startsOn}
          onChange={setStartsOn}
          today={today}
          error={touched ? errors.startsOn : undefined}
          hint={period === 'custom' ? undefined : `Each ${period === 'weekly' ? 'week' : 'month'} is counted from this date.`}
        />
        <DateField
          label={period === 'custom' ? 'Ends on' : 'Ends on (optional)'}
          value={endsOn}
          onChange={setEndsOn}
          today={today}
          quick="future"
          optional={period !== 'custom'}
          error={(touched && errors.endsOn) || fromApi('endsOn')}
        />
        <MoneyField
          label="Total limit"
          value={total}
          onChangeText={setTotal}
          hint="Covers all spending in this workspace for the period."
          error={(touched && errors.total) || fromApi('totalLimitKobo')}
        />

        <SectionHeader title="Category limits" />
        <Txt variant="caption" muted style={{ marginTop: -space.sm }}>
          Optional limits for categories, inside the total.
        </Txt>
        {lines.map((l, i) => (
          <Card key={l.key}>
            <Stack gap={space.md}>
              <Row>
                <View style={{ flex: 1 }}>
                  <SelectField
                    label="Category"
                    value={l.categoryId}
                    options={options.filter((o) => o.value === l.categoryId || !lines.some((x) => x.categoryId === o.value))}
                    onChange={(v) => setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, categoryId: v } : x)))}
                  />
                </View>
                <Pressable
                  onPress={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                  hitSlop={10}
                  accessibilityLabel="Remove category limit"
                  style={{ marginTop: 24, padding: 6 }}
                >
                  <Trash size={18} color={c.danger} />
                </Pressable>
              </Row>
              <MoneyField
                label="Limit"
                value={l.amount}
                onChangeText={(v) => setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, amount: v } : x)))}
                error={touched && lineKobo[i] === null ? 'Enter an amount' : undefined}
              />
            </Stack>
          </Card>
        ))}
        {touched && errors.lines ? (
          <Txt variant="caption" color={c.danger}>
            {errors.lines}
          </Txt>
        ) : null}
        {totalKobo !== null && lineSum > totalKobo ? (
          <Txt variant="caption" color={c.warning}>
            Category limits add up to {formatNaira(lineSum)}, more than the total.
          </Txt>
        ) : null}
        <Button
          title="Add category limit"
          variant="ghost"
          onPress={() => setLines((ls) => [...ls, { key: Date.now(), categoryId: '', amount: '' }])}
          disabled={!options.length}
        />

        <SectionHeader title="Alerts" />
        <Txt variant="caption" muted style={{ marginTop: -space.sm }}>
          Notify me when spending reaches
        </Txt>
        <Row wrap>
          {[50, 70, 80, 90, 100].map((p) => (
            <Chip key={p} label={`${p}%`} selected={alertPercent === p} onPress={() => setAlertPercent(p)} />
          ))}
        </Row>
        <ToggleRow label="Roll over what's left" detail="Unspent money carries into the next period. Overspending never does." value={rollover} onChange={setRollover} />
      </Stack>
    </Screen>
  );
}
