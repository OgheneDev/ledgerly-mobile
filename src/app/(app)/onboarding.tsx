import { useQueryClient } from '@tanstack/react-query';
import { Briefcase, Check } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useAccountForm } from '../../components/account-form';
import { LogoMark } from '../../components/brand';
import { Illustration } from '../../components/illustrations';
import { Button, Card, ErrorBanner, Field, Row, Screen, Stack, ToggleRow, Txt } from '../../components/ui';
import { api } from '../../lib/api';
import { todayIn } from '../../lib/dates';
import { useMe } from '../../lib/queries';
import { useSession } from '../../lib/session';
import { space, useColors } from '../../lib/theme';
import { useWorkspace } from '../../lib/workspace';

type Step = 'account' | 'business';

export default function Onboarding() {
  const c = useColors();
  const queryClient = useQueryClient();
  const me = useMe();
  const { signOut } = useSession();
  const { workspaces } = useWorkspace();
  const personal = workspaces.find((w) => w.type === 'personal');
  const today = todayIn(personal?.timezone);
  const account = useAccountForm(today);

  const [step, setStep] = useState<Step>('account');
  const [wantsBusiness, setWantsBusiness] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [busy, setBusy] = useState(false);
  const [accountAdded, setAccountAdded] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const hasBusiness = workspaces.some((w) => w.type === 'business');
  const firstName = me.data?.fullName.split(' ')[0];

  async function saveAccount(skip: boolean) {
    setError(null);
    if (!personal) return setError(new Error('Your personal workspace is still being set up. Pull to refresh.'));
    const draft = skip ? null : account.build();
    if (!skip && !draft) return;
    setBusy(true);
    try {
      if (draft) {
        await api(`/workspaces/${personal.id}/accounts`, { method: 'POST', body: draft });
        setAccountAdded(true);
        setAccountAdded(true);
      }
      setStep('business');
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    setError(null);
    if (wantsBusiness && !businessName.trim()) return setError(new Error('Name your business workspace, or turn it off.'));
    setBusy(true);
    try {
      if (wantsBusiness && !hasBusiness) {
        await api('/workspaces', { method: 'POST', body: { name: businessName.trim() } });
      } else if (!hasBusiness) {
        await api('/onboarding', { method: 'PATCH', body: { step: 'businessWorkspace', state: 'skipped' } });
      }
      await api('/onboarding', { method: 'PATCH', body: { step: 'categories', state: 'done' } });
      // The account step is marked done by the server when an account is added; mark skips here.
      if (!accountAdded && !me.data?.preferences?.onboardingState?.accounts) {
        await api('/onboarding', { method: 'PATCH', body: { step: 'accounts', state: 'skipped' } }).catch(() => undefined);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['workspaces'] }),
        queryClient.invalidateQueries({ queryKey: ['me'] }),
      ]);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      safeTop
      footer={
        step === 'account' ? (
          <Stack gap={space.sm}>
            <Button title="Add account" onPress={() => saveAccount(false)} loading={busy} />
            <Button title="I'll do this later" variant="ghost" onPress={() => saveAccount(true)} disabled={busy} />
          </Stack>
        ) : (
          <Button title="Go to my dashboard" onPress={finish} loading={busy} icon={<Check size={18} color={c.onPrimary} />} />
        )
      }
    >
      <Stack gap={space.lg}>
        <Row justify="space-between">
          <LogoMark size={36} />
          <Button title="Sign out" variant="ghost" size="sm" onPress={signOut} />
        </Row>
        <Steps current={step === 'account' ? 0 : 1} />
        {step === 'account' ? (
          <>
            <View style={{ alignItems: 'center' }}>
              <Illustration name="wallet" width={184} />
            </View>
            <View style={{ gap: 6 }}>
              <Txt variant="title">{firstName ? `Welcome, ${firstName}` : 'Welcome'}</Txt>
              <Txt muted>Start with an account you use every day. You can add the rest later.</Txt>
            </View>
            <ErrorBanner error={error} />
            {account.render(error)}
          </>
        ) : (
          <>
            <View style={{ alignItems: 'center' }}>
              <Illustration name="ready" width={184} />
            </View>
            <View style={{ gap: 6 }}>
              <Txt variant="title">Do you also run a business?</Txt>
              <Txt muted>
                A business workspace keeps its accounts, budgets and reports fully apart from your personal money.
              </Txt>
            </View>
            <ErrorBanner error={error} />
            {hasBusiness ? (
              <Card>
                <Txt>You already have a business workspace.</Txt>
              </Card>
            ) : (
              <Card>
                <Stack>
                  <Row gap={space.md}>
                    <Briefcase size={20} color={c.primary} />
                    <View style={{ flex: 1 }}>
                      <ToggleRow label="Create a business workspace" value={wantsBusiness} onChange={setWantsBusiness} />
                    </View>
                  </Row>
                  {wantsBusiness ? (
                    <Field label="Business name" value={businessName} onChangeText={setBusinessName} placeholder="e.g. Obi Studio" />
                  ) : null}
                </Stack>
              </Card>
            )}
          </>
        )}
      </Stack>
    </Screen>
  );
}

function Steps({ current }: { current: number }) {
  const c = useColors();
  return (
    <Row gap={6}>
      {[0, 1].map((i) => (
        <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= current ? c.primary : c.border }} />
      ))}
    </Row>
  );
}
