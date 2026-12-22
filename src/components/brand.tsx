import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { space, useColors } from '../lib/theme';
import { Row, Txt } from './ui';

/** Ledgerly mark: stacked ledger lines rising, in forest green with a lime accent. */
export function LogoMark({ size = 40 }: { size?: number }) {
  const c = useColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" accessibilityLabel="Ledgerly">
      <Rect width={40} height={40} rx={11} fill={c.primary} />
      <Path d="M11 27h18" stroke={c.onPrimary} strokeWidth={2.6} strokeLinecap="round" opacity={0.55} />
      <Path d="M11 21h12" stroke={c.onPrimary} strokeWidth={2.6} strokeLinecap="round" opacity={0.8} />
      <Path d="M11 15h7" stroke={c.onPrimary} strokeWidth={2.6} strokeLinecap="round" />
      <Path d="M24 16.5l5-4.5" stroke={c.accent} strokeWidth={2.6} strokeLinecap="round" />
    </Svg>
  );
}

export function AuthHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ gap: space.lg, marginBottom: space.xl }}>
      <Row gap={10}>
        <LogoMark size={34} />
        <Txt variant="heading" style={{ fontSize: 18 }}>
          Ledgerly
        </Txt>
      </Row>
      <View style={{ gap: 6 }}>
        <Txt variant="title">{title}</Txt>
        {subtitle ? <Txt muted>{subtitle}</Txt> : null}
      </View>
    </View>
  );
}
