import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../lib/motion';
import { useServerWaking } from '../lib/server-wake';
import { elevation, radius, space, useColors, useTheme } from '../lib/theme';
import { LogoLoader } from './brand';
import { Txt } from './ui';

const TITLE = 'Waking up the server';
const DETAIL = 'This can take up to a minute.';
/** Clears the navigation header, so its title and back button stay visible. */
const HEADER_HEIGHT = 56;

/** Shown on opening the app, until the account has loaded: the logo, writing its ledger lines. */
export function LaunchScreen() {
  const c = useColors();
  const waking = useServerWaking();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.xl, backgroundColor: c.background }}>
      <LogoLoader size={96} />
      {/* The height is reserved, so the logo doesn't jump when the message appears. */}
      <View accessibilityLiveRegion="polite" style={{ height: 52, alignItems: 'center', gap: 4 }}>
        {waking ? (
          <>
            <Txt variant="heading">{TITLE}</Txt>
            <Txt variant="caption" muted align="center">
              {DETAIL}
            </Txt>
          </>
        ) : null}
      </View>
    </View>
  );
}

/** Floats over any screen while the server starts, e.g. when signing in or after a long break. Tap to hide. */
export function ServerWakeBanner() {
  return useServerWaking() ? <Banner /> : null;
}

function Banner() {
  const { colors: c, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [enter] = useState(() => new Animated.Value(0));
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const anim = Animated.timing(enter, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [enter]);

  if (hidden) return null;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: insets.top + HEADER_HEIGHT,
        left: space.lg,
        right: space.lg,
        opacity: enter,
        transform: [{ translateY: reduced ? 0 : enter.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }],
      }}
    >
      <Pressable
        onPress={() => setHidden(true)}
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${TITLE}. ${DETAIL}`}
        accessibilityHint="Hides this message"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          padding: space.md,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.surface,
          ...elevation(isDark, 2),
        }}
      >
        <LogoLoader size={36} />
        <View style={{ flex: 1 }}>
          <Txt variant="label" weight="semibold">
            {TITLE}
          </Txt>
          <Txt variant="caption" muted>
            {DETAIL}
          </Txt>
        </View>
      </Pressable>
    </Animated.View>
  );
}
