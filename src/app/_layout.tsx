import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState, type ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '../lib/api';
import { useMe } from '../lib/queries';
import { SessionProvider, useSession } from '../lib/session';
import { ThemeProvider, useTheme } from '../lib/theme';

void SplashScreen.preventAutoHideAsync();

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (count, error) =>
          !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
      },
      mutations: { retry: false },
    },
  });
}

export default function RootLayout() {
  const [queryClient] = useState(makeQueryClient);
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <Themed>
            <Navigator ready={fontsLoaded} />
          </Themed>
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

/** The theme follows the user's saved preference once signed in. */
function Themed({ children }: { children: ReactNode }) {
  const { signedIn } = useSession();
  const me = useMe(signedIn);
  const preference = signedIn ? me.data?.preferences?.theme : undefined;
  return (
    <ThemeProvider preference={preference ?? 'light'}>
      <StatusBarForTheme />
      {children}
    </ThemeProvider>
  );
}

function StatusBarForTheme() {
  const { isDark, colors } = useTheme();
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
}

function Navigator({ ready }: { ready: boolean }) {
  const { ready: sessionReady, signedIn } = useSession();
  const { colors } = useTheme();
  const loaded = ready && sessionReady;

  useEffect(() => {
    if (loaded) void SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
