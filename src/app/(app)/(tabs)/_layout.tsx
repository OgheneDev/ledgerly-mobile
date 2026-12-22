import { Tabs } from 'expo-router/js-tabs';
import { ArrowLeftRight, ChartColumn, House, Menu, Target, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View, type ColorValue } from 'react-native';
import { haptic } from '../../../lib/motion';
import { font, useColors } from '../../../lib/theme';

/** The selected tab's icon sits on a sun-yellow pill (a soft one in dark mode). */
function TabIcon({ icon: Icon, focused, color }: { icon: LucideIcon; focused: boolean; color: ColorValue }) {
  const c = useColors();
  return (
    <View
      style={{
        width: 52,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? c.tabPill : 'transparent',
      }}
    >
      <Icon color={color as string} size={20} strokeWidth={focused ? 2.3 : 2} />
    </View>
  );
}

function icon(Icon: LucideIcon) {
  return function TabBarIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return <TabIcon icon={Icon} focused={focused} color={color} />;
  };
}

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenListeners={{ tabPress: () => haptic.select() }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.tabActive,
        tabBarInactiveTintColor: c.textFaint,
        tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 11 },
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
        sceneStyle: { backgroundColor: c.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Overview', tabBarIcon: icon(House) }} />
      <Tabs.Screen name="transactions" options={{ title: 'Activity', tabBarIcon: icon(ArrowLeftRight) }} />
      <Tabs.Screen name="plan" options={{ title: 'Plan', tabBarIcon: icon(Target) }} />
      <Tabs.Screen name="insights" options={{ title: 'Insights', tabBarIcon: icon(ChartColumn) }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: icon(Menu) }} />
    </Tabs>
  );
}
