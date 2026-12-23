import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useReducedMotion } from '../lib/motion';
import { space } from '../lib/theme';
import { Illustration, type IllustrationName } from './illustrations';
import { Row, Txt } from './ui';

/** Brand colors of the mark; fixed so it matches the app icon in both themes. */
export const brand = { sun: '#FFC83D', ink: '#1A1A2E', coral: '#FF5A5F', teal: '#13A88F' };

/** Ledgerly mark: an ink "L" with ledger lines rising inside it, on sunny yellow. Same drawing as assets/icon.png. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityLabel="Ledgerly">
      <Rect width={1024} height={1024} rx={230} fill={brand.sun} />
      <Rect x={290} y={230} width={140} height={564} rx={70} fill={brand.ink} />
      <Rect x={290} y={654} width={444} height={140} rx={70} fill={brand.ink} />
      <Rect x={500} y={474} width={234} height={96} rx={48} fill={brand.coral} />
      <Rect x={500} y={330} width={150} height={96} rx={48} fill={brand.teal} />
    </Svg>
  );
}

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** The mark while something loads: its two ledger lines write themselves in, over and over. Still with Reduce Motion on. */
export function LogoLoader({ size = 40 }: { size?: number }) {
  const reduced = useReducedMotion();
  const [t] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduced) {
      t.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        // SVG widths can't use the native driver.
        Animated.timing(t, { toValue: 0, duration: 450, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
        Animated.timing(t, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
        Animated.delay(350),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, t]);
  const teal = t.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 150, 150] });
  const coral = t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, 234] });
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityLabel="Loading">
      <Rect width={1024} height={1024} rx={230} fill={brand.sun} />
      <Rect x={290} y={230} width={140} height={564} rx={70} fill={brand.ink} />
      <Rect x={290} y={654} width={444} height={140} rx={70} fill={brand.ink} />
      <AnimatedRect x={500} y={474} width={coral} height={96} rx={48} fill={brand.coral} />
      <AnimatedRect x={500} y={330} width={teal} height={96} rx={48} fill={brand.teal} />
    </Svg>
  );
}

export function AuthHeader({ title, subtitle, illustration }: { title: string; subtitle?: string; illustration?: IllustrationName }) {
  return (
    <View style={{ gap: space.lg, marginBottom: space.xl }}>
      <Row gap={10}>
        <LogoMark size={34} />
        <Txt variant="heading" style={{ fontSize: 18 }}>
          Ledgerly
        </Txt>
      </Row>
      {illustration ? (
        <View style={{ alignItems: 'center', marginVertical: space.sm }}>
          <Illustration name={illustration} width={200} />
        </View>
      ) : null}
      <View style={{ gap: 6 }}>
        <Txt variant="title">{title}</Txt>
        {subtitle ? <Txt muted>{subtitle}</Txt> : null}
      </View>
    </View>
  );
}
