import { Tabs } from 'expo-router/js-tabs';
import { ArrowLeftRight, ChartColumn, House, Menu, Target } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import { font, useColors } from '../../../lib/theme';

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textFaint,
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 11 },
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
        sceneStyle: { backgroundColor: c.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Overview', tabBarIcon: ({ color, size }) => <House color={color} size={size - 2} /> }} />
      <Tabs.Screen
        name="transactions"
        options={{ title: 'Activity', tabBarIcon: ({ color, size }) => <ArrowLeftRight color={color} size={size - 2} /> }}
      />
      <Tabs.Screen name="plan" options={{ title: 'Plan', tabBarIcon: ({ color, size }) => <Target color={color} size={size - 2} /> }} />
      <Tabs.Screen
        name="insights"
        options={{ title: 'Insights', tabBarIcon: ({ color, size }) => <ChartColumn color={color} size={size - 2} /> }}
      />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: ({ color, size }) => <Menu color={color} size={size - 2} /> }} />
    </Tabs>
  );
}
