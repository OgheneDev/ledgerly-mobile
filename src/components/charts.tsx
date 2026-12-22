import { useState } from 'react';
import { Animated, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { categoryColors, categoryStyle } from '../lib/category-style';
import { formatMonth } from '../lib/dates';
import { formatCompact, formatNaira, toChartNumber } from '../lib/money';
import { font, space, useColors } from '../lib/theme';
import { CategoryIcon } from './labels';
import { Row, Txt, useGrow } from './ui';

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

/** Share by category: icon, name, share and amount, with a bar in the category's colour. */
export function CategoryBars({
  rows,
}: {
  rows: { name: string; amountKobo: string; percent: number }[];
}) {
  return (
    <View style={{ gap: space.md + 2 }}>
      {rows.map((r, i) => (
        <CategoryBarRow key={`${r.name}-${i}`} row={r} />
      ))}
    </View>
  );
}

function CategoryBarRow({ row: r }: { row: { name: string; amountKobo: string; percent: number } }) {
  const c = useColors();
  const grow = useGrow(Math.max(r.percent, 1) / 100);
  return (
    <Row gap={space.md}>
      <CategoryIcon name={r.name} size={34} />
      <View style={{ flex: 1, gap: 6 }}>
        <Row justify="space-between">
          <Txt variant="label" numberOfLines={1} style={{ flex: 1 }}>
            {r.name}
          </Txt>
          <Txt variant="caption" muted>
            {r.percent}%
          </Txt>
          <Txt variant="label" weight="semibold" style={{ minWidth: 88, textAlign: 'right' }}>
            {formatNaira(r.amountKobo, { whole: true })}
          </Txt>
        </Row>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surfaceMuted, overflow: 'hidden' }}>
          <Animated.View
            style={{
              width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
              height: '100%',
              borderRadius: 3,
              backgroundColor: categoryColors[categoryStyle(r.name).color].base,
            }}
          />
        </View>
      </View>
    </Row>
  );
}

/** The largest categories by colour, the rest grouped as "Other". */
function topParts(rows: { name: string; percent: number }[], keep: number, otherColor: string) {
  const top = rows.slice(0, keep).map((r) => ({ name: r.name, percent: r.percent, color: categoryColors[categoryStyle(r.name).color].base }));
  const rest = rows.slice(keep).reduce((sum, r) => sum + r.percent, 0);
  return rest > 0 ? [...top, { name: 'Other', percent: rest, color: otherColor }] : top;
}

/**
 * One bar split by category, each in its category color, with a legend: where the month's money went.
 * The four largest are shown by name; the rest are grouped as "Other". The bar grows in from the left.
 */
export function SpendingBar({ rows }: { rows: { name: string; percent: number }[] }) {
  const c = useColors();
  const parts = topParts(rows, 4, c.textFaint);
  const grow = useGrow(1, 900);
  return (
    <View style={{ gap: space.md }}>
      <Animated.View
        style={{ flexDirection: 'row', gap: 3, height: 12, width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }}
        accessibilityLabel={parts.map((p) => `${p.name} ${p.percent}%`).join(', ')}
      >
        {parts.map((p) => (
          <View key={p.name} style={{ flex: Math.max(p.percent, 2), backgroundColor: p.color, borderRadius: 6 }} />
        ))}
      </Animated.View>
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

/**
 * Spending (or income) by category as a donut, the total in the middle. The five largest categories
 * get their own colour; the rest are grouped. It eases in when it appears.
 */
export function DonutChart({
  rows,
  totalKobo,
  label,
  size = 196,
}: {
  rows: { name: string; percent: number }[];
  totalKobo: string;
  label: string;
  size?: number;
}) {
  const c = useColors();
  const parts = topParts(rows, 5, c.textFaint);
  const stroke = 26;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const sum = parts.reduce((a, p) => a + p.percent, 0) || 1;
  const gap = parts.length > 1 ? 3 : 0;
  const appear = useGrow(1, 600);
  // Where each segment starts along the ring.
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((a, p) => a + (p.percent / sum) * circumference, 0));
  return (
    <Animated.View
      accessibilityLabel={`${label}: ${parts.map((p) => `${p.name} ${p.percent}%`).join(', ')}`}
      style={{
        width: size,
        height: size,
        alignSelf: 'center',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: appear,
        transform: [
          { scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) },
          { rotate: appear.interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '0deg'] }) },
        ],
      }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surfaceMuted} strokeWidth={stroke} fill="none" />
        {parts.map((p, i) => {
          const len = Math.max((p.percent / sum) * circumference - gap, 1);
          return (
            <Circle
              key={p.name}
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={p.color}
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={`${len} ${circumference - len}`}
              strokeDashoffset={-starts[i]}
            />
          );
        })}
      </Svg>
      <Txt variant="caption" muted>
        {label}
      </Txt>
      <Txt variant="heading" weight="bold" style={{ fontSize: 18 }}>
        {formatNaira(totalKobo, { whole: true })}
      </Txt>
    </Animated.View>
  );
}

/**
 * What was left each month (income minus spending) as a line over a soft teal area, with a dashed
 * zero line for reference. Months that ended below zero get a coral dot.
 */
export function NetTrendChart({ periods, height = 150 }: { periods: { period: string; netKobo: string }[]; height?: number }) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const values = periods.map((p) => toChartNumber(p.netKobo));
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const span = max - min || 1;
  const top = 12;
  const bottom = height - 26;
  const padX = 14;
  const x = (i: number) => padX + (periods.length === 1 ? (width - 2 * padX) / 2 : (i * (width - 2 * padX)) / (periods.length - 1));
  const y = (v: number) => top + ((max - v) / span) * (bottom - top);
  const zero = y(0);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(values.length - 1).toFixed(1)} ${zero.toFixed(1)} L${x(0).toFixed(1)} ${zero.toFixed(1)} Z`;
  const last = values.length - 1;
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={{ height }}
      accessibilityLabel={`Net by month: ${periods.map((p) => `${formatMonth(p.period)} ${formatNaira(p.netKobo, { whole: true, sign: true })}`).join(', ')}`}
    >
      {width > 0 && values.length ? (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="netArea" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.chartIncome} stopOpacity={0.28} />
              <Stop offset="1" stopColor={c.chartIncome} stopOpacity={0.02} />
            </LinearGradient>
          </Defs>
          <Line x1={0} x2={width} y1={zero} y2={zero} stroke={c.border} strokeWidth={1} strokeDasharray="3,4" />
          <Path d={area} fill="url(#netArea)" />
          <Path d={line} stroke={c.chartIncome} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {values.map((v, i) => (
            <Circle
              key={periods[i].period}
              cx={x(i)}
              cy={y(v)}
              r={i === last ? 5 : 3}
              fill={v < 0 ? c.chartExpense : i === last ? c.chartIncome : c.surface}
              stroke={v < 0 ? c.chartExpense : c.chartIncome}
              strokeWidth={2}
            />
          ))}
          {periods.map((p, i) => (
            <SvgText
              key={p.period}
              x={x(i)}
              y={height - 6}
              fontSize={10.5}
              fontFamily={i === last ? font.semibold : font.regular}
              fill={i === last ? c.text : c.textFaint}
              textAnchor="middle"
            >
              {formatMonth(p.period)}
            </SvgText>
          ))}
        </Svg>
      ) : null}
    </View>
  );
}
