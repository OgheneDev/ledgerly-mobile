import { Stack } from 'expo-router';
import { ServerWakeBanner } from '../../components/server-wake';
import { font, useColors } from '../../lib/theme';

export const unstable_settings = { anchor: 'sign-in' };

export default function AuthLayout() {
  const c = useColors();
  return (
    <>
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTransparent: false,
          headerStyle: { backgroundColor: c.background },
          headerTintColor: c.text,
          headerTitle: '',
          headerBackTitleStyle: { fontFamily: font.medium },
          contentStyle: { backgroundColor: c.background },
        }}
      >
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="verify" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="reset-password" />
      </Stack>
      <ServerWakeBanner />
    </>
  );
}
