import { Plus } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { space, useColors } from '../lib/theme';

export function Fab({ onPress, label = 'Add transaction' }: { onPress: () => void; label?: string }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        position: 'absolute',
        right: space.lg,
        bottom: space.lg,
        width: 56,
        height: 56,
        borderRadius: 18,
        backgroundColor: pressed ? c.accentPressed : c.accent,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.18,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 4,
      })}
    >
      <Plus size={26} color={c.onAccent} strokeWidth={2.4} />
    </Pressable>
  );
}
