import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { categoryColors, categoryStyle } from '../lib/category-style';
import { formatMonth } from '../lib/dates';
import { formatCompact, formatNaira, toChartNumber } from '../lib/money';
import { font, space, useColors } from '../lib/theme';
import { Row, Txt } from './ui';

type Period = { period: string; incomeKobo: string; expenseKobo: string };

/**
 * Income against expenses per period: answers "am I spending more than I earn?".
 * Values are scaled for drawing only; labels come from the exact kobo strings.
 */
export function IncomeExpenseChart({ periods, height = 180 }: { periods: Period[]; height?: number }) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const max = Math.max(1, ...periods.flatMap((p) => [toChartNumber(p.incomeKobo), toChartNumber(p.expenseKobo)]));
  const axisWidth = 44;
  const chartHeight = height - 22;
  const plotWidth = Math.max(0, width - axisWidth);
  const slot = periods.length ? plotWidth / periods.length : 0;
  const barWidth = Math.min(16, Math.max(4, slot / 3.2));
  const scale = (v: number) => (v / max) * (chartHeight - 8);
  const active = selected ?? periods.length - 1;
  const focus = periods[active];

  return (
    <View>
      {focus ? (
        <Row gap={space.lg} style={{ marginBottom: space.md }}>
          <Legend color={c.chartIncome} label="Income" value={formatNaira(focus.incomeKobo, { whole: true })} />
          <Legend color={c.chartExpense} label="Expenses" value={formatNaira(focus.expenseKobo, { whole: true })} />
          <Txt variant="caption" faint style={{ marginLeft: 'auto' }}>
            {formatMonth(focus.period, true)}
          </Txt>
        </Row>
      ) : null}
      <View onLayout={onLayout} style={{ height }} accessibilityLabel="Income and expenses by month">
        {width > 0 ? (
          <Svg width={width} height={height}>
            {[0, 0.5, 1].map((t) => {
              const y = chartHeight - t * (chartHeight - 8);
              return (
                <Line key={t} x1={axisWidth} x2={width} y1={y} y2={y} stroke={c.border} strokeWidth={1} strokeDasharray={t ? '3,4' : undefined} />
              );
            })}
            {[0.5, 1].map((t) => (
              <SvgText
                key={t}
                x={axisWidth - 6}
                y={chartHeight - t * (chartHeight - 8) + 4}
                fontSize={10}
                fontFamily={font.regular}
                fill={c.textFaint}
                textAnchor="end"
              >
                {formatCompact(BigInt(Math.round(max * t)) * 100n)}
              </SvgText>
            ))}
            {periods.map((p, i) => {
              const x = axisWidth + i * slot + slot / 2;
              const inc = scale(toChartNumber(p.incomeKobo));
              const exp = scale(toChartNumber(p.expenseKobo));
              const dim = i !== active ? 0.45 : 1;
              return (
                <G key={p.period}>
                  <Rect
                    x={x - barWidth - 1.5}
                    y={chartHeight - inc}
                    width={barWidth}
                    height={Math.max(inc, 1)}
                    rx={3}
                    fill={c.chartIncome}
                    opacity={dim}
                  />
                  <Rect
                    x={x + 1.5}
                    y={chartHeight - exp}
                    width={barWidth}
                    height={Math.max(exp, 1)}
                    rx={3}
                    fill={c.chartExpense}
                    opacity={dim}
                  />
                  <Rect x={x - slot / 2} y={0} width={slot} height={height} fill="transparent" onPress={() => setSelected(i)} />
                  <SvgText
                    x={x}
                    y={height - 4}
                    fontSize={10.5}
                    fontFamily={i === active ? font.semibold : font.regular}
                    fill={i === active ? c.text : c.textFaint}
                    textAnchor="middle"
                  >
                    {formatMonth(p.period)}
                  </SvgText>
                </G>
              );
            })}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <View>
      <Row gap={6}>
        <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: color }} />
        <Txt variant="caption" muted>
          {label}
        </Txt>
      </Row>
      <Txt variant="label" weight="semibold">
        {value}
      </Txt>
    </View>
  );
}

/** Share of spending by category, as horizontal bars. */
export function CategoryBars({
  rows,
}: {
  rows: { name: string; amountKobo: string; percent: number }[];
}) {
  const c = useColors();
  return (
    <View style={{ gap: space.md }}>
      {rows.map((r, i) => (
        <View key={`${r.name}-${i}`} style={{ gap: 6 }}>
          <Row justify="space-between">
            <Txt variant="label" numberOfLines={1} style={{ flex: 1 }}>
              {r.name}
            </Txt>
            <Txt variant="caption" muted>
              {r.percent}%
            </Txt>
            <Txt variant="label" weight="semibold" style={{ minWidth: 92, textAlign: 'right' }}>
              {formatNaira(r.amountKobo, { whole: true })}
            </Txt>
          </Row>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surfaceMuted, overflow: 'hidden' }}>
            <View
              style={{
                width: `${Math.max(r.percent, 1)}%`,
                height: '100%',
                borderRadius: 3,
                backgroundColor: categoryColors[categoryStyle(r.name).color].base,
              }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * One bar split by category, each in its category color, with a legend: where the month's money went.
 * The four largest are shown by name; the rest are grouped as "Other".
 */
export function SpendingBar({ rows }: { rows: { name: string; percent: number }[] }) {
  const c = useColors();
  const top = rows.slice(0, 4).map((r) => ({ ...r, color: categoryColors[categoryStyle(r.name).color].base }));
  const rest = rows.slice(4).reduce((sum, r) => sum + r.percent, 0);
  const parts = rest > 0 ? [...top, { name: 'Other', percent: rest, color: c.textFaint }] : top;
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', gap: 3, height: 12 }} accessibilityLabel={parts.map((p) => `${p.name} ${p.percent}%`).join(', ')}>
        {parts.map((p) => (
          <View key={p.name} style={{ flex: Math.max(p.percent, 2), backgroundColor: p.color, borderRadius: 6 }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 }}>
        {parts.map((p) => (
          <Row key={p.name} gap={6}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: p.color }} />
            <Txt variant="caption" muted>
              {p.name} {p.percent}%
            </Txt>
          </Row>
        ))}
      </View>
    </View>
  );
}
