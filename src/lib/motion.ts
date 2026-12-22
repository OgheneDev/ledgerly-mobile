import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/** True while the device's Reduce Motion setting is on: animations then jump to their end. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setReduced(v))
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

const supported = Platform.OS === 'ios' || Platform.OS === 'android';

/** Light haptic feedback. Silently does nothing where haptics are unavailable. */
export const haptic = {
  /** A button or card press. */
  tap: () => {
    if (supported) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  },
  /** Moving between options: tabs, chips, segments. */
  select: () => {
    if (supported) Haptics.selectionAsync().catch(() => undefined);
  },
  /** Something was saved. */
  success: () => {
    if (supported) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  },
};
