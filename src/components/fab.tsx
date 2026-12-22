import { Plus } from 'lucide-react-native';
import { elevation, radius, space, useTheme } from '../lib/theme';
import { PressScale } from './ui';

export function Fab({ onPress, label = 'Add transaction' }: { onPress: () => void; label?: string }) {
  const { colors: c, isDark } = useTheme();
  return (
    <PressScale
      onPress={onPress}
      accessibilityLabel={label}
      scaleTo={0.9}
      style={{
        position: 'absolute',
        right: space.lg,
        bottom: space.lg,
        width: 58,
        height: 58,
        borderRadius: radius.xl - 4,
        backgroundColor: c.accent,
        alignItems: 'center',
        justifyContent: 'center',
        ...elevation(false, 2),
        // A shadow doesn't read on the dark background; a fine outline separates the button instead.
        ...(isDark ? { borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' } : null),
      }}
    >
      <Plus size={26} color={c.onAccent} strokeWidth={2.4} />
    </PressScale>
  );
}
