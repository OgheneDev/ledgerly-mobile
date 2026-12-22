import { Trash } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { formatNaira, parseNaira } from '../lib/money';
import { space, useColors } from '../lib/theme';
import { Button, Card, MoneyField, Row, SelectField, Stack, Txt, type Option } from './ui';

export type SplitLine = { key: number; categoryId: string; amount: string };

/** Checks a split against the total, to the kobo. Returns the API body, or an error to show. */
export function checkSplit(lines: SplitLine[], totalKobo: number | null) {
  const amounts = lines.map((l) => parseNaira(l.amount));
  const sum = amounts.reduce<number>((s, a) => s + (a ?? 0), 0);
  let error: string | undefined;
  if (lines.length < 2) error = 'A split needs at least two categories';
  else if (lines.some((l, i) => !l.categoryId || amounts[i] === null)) error = 'Choose a category and amount on every line';
  else if (new Set(lines.map((l) => l.categoryId)).size !== lines.length) error = 'Use each category once';
  else if (totalKobo !== null && sum !== totalKobo) error = 'The split must add up to the amount';
  return {
    error,
    sum,
    remaining: totalKobo === null ? null : totalKobo - sum,
    body: error ? null : lines.map((l, i) => ({ categoryId: l.categoryId, amountKobo: amounts[i]! })),
  };
}

export function SplitEditor({
  lines,
  onChange,
  options,
  totalKobo,
  showErrors,
}: {
  lines: SplitLine[];
  onChange: (lines: SplitLine[]) => void;
  options: Option[];
  totalKobo: number | null;
  showErrors: boolean;
}) {
  const c = useColors();
  const check = checkSplit(lines, totalKobo);
  const update = (key: number, patch: Partial<SplitLine>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  return (
    <Stack gap={space.sm}>
      {lines.map((l) => (
        <Card key={l.key} style={{ padding: space.md }}>
          <Stack gap={space.sm}>
            <Row align="flex-end">
              <View style={{ flex: 1 }}>
                <SelectField
                  label="Category"
                  value={l.categoryId}
                  options={options.filter((o) => o.value === l.categoryId || !lines.some((x) => x.categoryId === o.value))}
                  onChange={(v) => update(l.key, { categoryId: v })}
                />
              </View>
              {lines.length > 2 ? (
                <Pressable
                  onPress={() => onChange(lines.filter((x) => x.key !== l.key))}
                  hitSlop={10}
                  accessibilityLabel="Remove line"
                  style={{ padding: 12 }}
                >
                  <Trash size={18} color={c.danger} />
                </Pressable>
              ) : null}
            </Row>
            <MoneyField label="Amount" value={l.amount} onChangeText={(v) => update(l.key, { amount: v })} />
          </Stack>
        </Card>
      ))}
      <Row justify="space-between">
        <Button
          title="Add line"
          variant="ghost"
          size="sm"
          onPress={() => onChange([...lines, { key: Date.now(), categoryId: '', amount: '' }])}
          disabled={lines.length >= 20}
        />
        {check.remaining !== null ? (
          <Txt variant="caption" color={check.remaining === 0 ? c.primary : c.warning}>
            {check.remaining === 0
              ? 'Adds up'
              : check.remaining > 0
                ? `${formatNaira(check.remaining)} left to split`
                : `${formatNaira(-check.remaining)} too much`}
          </Txt>
        ) : null}
      </Row>
      {showErrors && check.error ? (
        <Txt variant="caption" color={c.danger}>
          {check.error}
        </Txt>
      ) : null}
    </Stack>
  );
}
