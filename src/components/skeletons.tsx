import type { ReactNode } from 'react';
import { View } from 'react-native';
import { radius, space } from '../lib/theme';
import { Card, Divider, Row, Screen, Skeleton, SkeletonList, Stack } from './ui';

/** Page-shaped placeholders, so content lands where its outline already was. */

const times = (n: number, render: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => render(i));

/** Groups placeholders into one "Loading" announcement for screen readers. */
function Busy({ children, gap = space.lg }: { children: ReactNode; gap?: number }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading" style={{ gap }}>
      {children}
    </View>
  );
}

/** A card of list rows. */
export function ListCardSkeleton({ rows = 5, icon = true }: { rows?: number; icon?: boolean }) {
  return (
    <Card padded={false}>
      <SkeletonList rows={rows} icon={icon} />
    </Card>
  );
}

/** The card at the top of a detail page: a label, a big amount and a line under it. */
export function SummarySkeleton({ progress }: { progress?: boolean }) {
  return (
    <Card>
      <Stack gap={space.md}>
        <Skeleton width={96} height={11} />
        <Skeleton width="62%" height={30} round={9} />
        <Skeleton width="40%" height={12} />
        {progress ? <Skeleton height={10} round={10} /> : null}
      </Stack>
    </Card>
  );
}

/** Label and value pairs. */
export function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <Card style={{ paddingVertical: space.sm }}>
      {times(rows, (i) => (
        <View key={i}>
          {i > 0 ? <Divider /> : null}
          <Row justify="space-between" style={{ paddingVertical: 14 }}>
            <Skeleton width={i % 2 ? 72 : 104} height={13} />
            <Skeleton width={i % 2 ? 104 : 84} height={13} />
          </Row>
        </View>
      ))}
    </Card>
  );
}

/** A detail page. The parts follow the page they stand in for. */
export function DetailSkeleton({
  hero = 'card',
  progress,
  rows = 3,
  buttons = 0,
  list = 0,
}: {
  /** `center` is the icon, amount and title at the top of a transaction. */
  hero?: 'card' | 'center';
  progress?: boolean;
  rows?: number;
  buttons?: number;
  list?: number;
}) {
  return (
    <Screen>
      <Busy>
        {hero === 'card' ? (
          <SummarySkeleton progress={progress} />
        ) : (
          <View style={{ alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
            <Skeleton width={38} height={38} round={13} />
            <Skeleton width={190} height={32} round={9} />
            <Skeleton width={130} height={15} />
            <Skeleton width={64} height={20} round={radius.pill} />
          </View>
        )}
        {rows ? <RowsSkeleton rows={rows} /> : null}
        {buttons ? (
          <Row>
            {times(buttons, (i) => (
              <Skeleton key={i} height={52} round={radius.md + 2} style={{ flex: 1 }} />
            ))}
          </Row>
        ) : null}
        {list ? (
          <Stack gap={space.md}>
            <Skeleton width={120} height={16} />
            <ListCardSkeleton rows={list} icon={false} />
          </Stack>
        ) : null}
      </Busy>
    </Screen>
  );
}

/** A form that is waiting for the values it will edit. */
export function FormSkeleton({ fields = 5 }: { fields?: number }) {
  return (
    <Screen>
      <Busy>
        {times(fields, (i) => (
          <View key={i} style={{ gap: space.sm }}>
            <Skeleton width={i % 2 ? 72 : 100} height={12} />
            <Skeleton height={50} round={radius.md} />
          </View>
        ))}
      </Busy>
    </Screen>
  );
}

/** Budget cards: a name, its dates and a progress bar. */
export function BudgetsSkeleton() {
  return (
    <Busy gap={space.sm}>
      {times(3, (i) => (
        <Card key={i}>
          <Stack gap={space.md}>
            <Row justify="space-between">
              <View style={{ gap: 6 }}>
                <Skeleton width={130} height={14} />
                <Skeleton width={96} height={11} />
              </View>
              <Skeleton width={46} height={20} round={radius.pill} />
            </Row>
            <Skeleton height={6} />
            <Row justify="space-between">
              <Skeleton width={120} height={11} />
              <Skeleton width={64} height={11} />
            </Row>
          </Stack>
        </Card>
      ))}
    </Busy>
  );
}

/** Goal cards: a ring beside a name and amounts. */
export function GoalsSkeleton() {
  return (
    <Busy gap={space.sm}>
      {times(3, (i) => (
        <Card key={i}>
          <Row gap={space.lg}>
            <Skeleton width={64} height={64} round={32} />
            <View style={{ flex: 1, gap: 8 }}>
              <Skeleton width="55%" height={14} />
              <Skeleton width="75%" height={11} />
              <Skeleton width="45%" height={11} />
            </View>
          </Row>
        </Card>
      ))}
    </Busy>
  );
}

/** Expected income: the total still to receive, then the payments. */
export function IncomeSkeleton() {
  return (
    <Busy gap={space.sm}>
      <Card>
        <Stack gap={space.md}>
          <Skeleton width={110} height={11} />
          <Skeleton width="50%" height={24} round={8} />
        </Stack>
      </Card>
      <ListCardSkeleton rows={4} icon={false} />
    </Busy>
  );
}

const BAR_HEIGHTS = [70, 110, 84, 132, 96, 120];

/** Pairs of bars, like the income and spending chart. */
export function BarsSkeleton() {
  return (
    <Busy>
      <Row justify="space-between" align="flex-end" style={{ height: 180, paddingHorizontal: space.sm }}>
        {BAR_HEIGHTS.map((h, i) => (
          <Row key={i} gap={4} align="flex-end">
            <Skeleton width={12} height={h} round={4} />
            <Skeleton width={12} height={h * 0.65} round={4} />
          </Row>
        ))}
      </Row>
    </Busy>
  );
}

/** The category donut and the bars under it. */
export function BreakdownSkeleton() {
  return (
    <Busy>
      <View style={{ alignItems: 'center' }}>
        <Skeleton width={196} height={196} round={98} />
      </View>
      <Divider />
      {times(4, (i) => (
        <View key={i} style={{ gap: 8 }}>
          <Row justify="space-between">
            <Skeleton width={i % 2 ? 84 : 116} height={13} />
            <Skeleton width={70} height={13} />
          </Row>
          <Skeleton height={6} />
        </View>
      ))}
    </Busy>
  );
}
