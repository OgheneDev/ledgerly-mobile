import { Stack } from 'expo-router';
import { LaunchScreen, ServerWakeBanner } from '../../components/server-wake';
import { ErrorState } from '../../components/ui';
import { PushNotifications } from '../../lib/push';
import { useMe } from '../../lib/queries';
import { font, useColors } from '../../lib/theme';
import { WorkspaceProvider, useWorkspace } from '../../lib/workspace';

export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  return (
    <WorkspaceProvider>
      <AppStack />
    </WorkspaceProvider>
  );
}

function AppStack() {
  const c = useColors();
  const me = useMe();
  const { loading, workspace, error, retry } = useWorkspace();

  if (me.isPending || loading) return <LaunchScreen />;
  // Only when there is no profile at all: a failed refresh keeps the one we have.
  if (!me.data) return <ErrorState error={me.error} onRetry={() => me.refetch()} />;
  // Without this, a failed request looks like having no workspace, which means onboarding.
  if (error) return <ErrorState error={error} onRetry={retry} />;

  const state = me.data.preferences?.onboardingState ?? {};
  const onboarded = !!state.accounts && !!workspace;

  return (
    <>
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTransparent: false,
          headerStyle: { backgroundColor: c.background },
          headerTintColor: c.text,
          headerTitleStyle: { fontFamily: font.semibold, fontSize: 17 },
          headerBackTitleStyle: { fontFamily: font.medium },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: c.background },
        }}
      >
        <Stack.Protected guard={onboarded}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="transaction/new" options={{ title: 'New transaction', presentation: 'modal' }} />
          <Stack.Screen name="transaction/[id]" options={{ title: 'Transaction' }} />
          <Stack.Screen name="transaction/edit/[id]" options={{ title: 'Edit transaction', presentation: 'modal' }} />
          <Stack.Screen name="accounts/index" options={{ title: 'Accounts' }} />
          <Stack.Screen name="accounts/new" options={{ title: 'New account', presentation: 'modal' }} />
          <Stack.Screen name="accounts/[id]" options={{ title: 'Account' }} />
          <Stack.Screen name="budgets/new" options={{ title: 'New budget', presentation: 'modal' }} />
          <Stack.Screen name="budgets/[id]" options={{ title: 'Budget' }} />
          <Stack.Screen name="goals/new" options={{ title: 'New savings goal', presentation: 'modal' }} />
          <Stack.Screen name="goals/[id]" options={{ title: 'Savings goal' }} />
          <Stack.Screen name="bills/new" options={{ title: 'New bill or debt', presentation: 'modal' }} />
          <Stack.Screen name="bills/[id]" options={{ title: 'Bill' }} />
          <Stack.Screen name="income/new" options={{ title: 'Expected payment', presentation: 'modal' }} />
          <Stack.Screen name="income/[id]" options={{ title: 'Expected payment' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="categories" options={{ title: 'Categories' }} />
          <Stack.Screen name="workspaces" options={{ title: 'Workspaces' }} />
          <Stack.Screen name="settings/profile" options={{ title: 'Profile & appearance' }} />
          <Stack.Screen name="settings/notifications" options={{ title: 'Notification settings' }} />
          <Stack.Screen name="settings/security" options={{ title: 'Security' }} />
          <Stack.Screen name="transaction/move-workspace" options={{ title: 'Move between workspaces', presentation: 'modal' }} />
          <Stack.Screen name="imports/index" options={{ title: 'CSV imports' }} />
          <Stack.Screen name="imports/new" options={{ title: 'Import a statement' }} />
          <Stack.Screen name="imports/[id]" options={{ title: 'Review import' }} />
          <Stack.Screen name="reconcile/new" options={{ title: 'Reconcile', presentation: 'modal' }} />
          <Stack.Screen name="reconcile/[id]" options={{ title: 'Reconcile' }} />
          <Stack.Screen name="recurring/index" options={{ title: 'Recurring transactions' }} />
          <Stack.Screen name="recurring/new" options={{ title: 'New recurring transaction', presentation: 'modal' }} />
          <Stack.Screen name="allocations/index" options={{ title: 'Income allocation' }} />
          <Stack.Screen name="allocations/apply" options={{ title: 'Plan this income' }} />
          <Stack.Screen name="allocations/template" options={{ title: 'Template', presentation: 'modal' }} />
          <Stack.Screen name="allocations/[id]" options={{ title: 'Income plan' }} />
        </Stack.Protected>
        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
      <ServerWakeBanner />
      {/* After onboarding: a tapped push opens screens that only exist from then on. */}
      {onboarded ? <PushNotifications /> : null}
    </>
  );
}
