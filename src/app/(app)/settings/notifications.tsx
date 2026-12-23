import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import { Button, Card, Divider, ErrorBanner, Screen, Stack, ToggleRow, Txt } from '../../../components/ui';
import { pushPermission, pushSupported } from '../../../lib/push';
import { useMe, useWrite } from '../../../lib/queries';
import type { NotificationSettings } from '../../../lib/types';
import { space } from '../../../lib/theme';

const ROWS: { key: keyof NotificationSettings; label: string; detail: string }[] = [
  { key: 'budgetAlerts', label: 'Budget alerts', detail: 'When spending nears or passes a limit' },
  { key: 'billReminders', label: 'Bill reminders', detail: 'Before bills are due, and when they are overdue' },
  { key: 'paymentReminders', label: 'Expected payments', detail: "When money you're owed is due or late" },
  { key: 'goalAlerts', label: 'Savings goals', detail: 'When you reach a goal' },
];

/** Whether this phone lets Ledgerly show notifications; rechecked on return from system settings. */
function usePushAllowed() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const check = useCallback(() => {
    pushPermission()
      .then((p) => setAllowed(p.granted))
      .catch(() => setAllowed(null));
  }, []);
  useEffect(() => {
    if (!pushSupported) return;
    check();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => sub.remove();
  }, [check]);
  return allowed;
}

export default function NotificationSettingsScreen() {
  const me = useMe();
  const write = useWrite();
  const settings = me.data?.preferences?.notificationSettings ?? {};
  const pushAllowed = usePushAllowed();

  return (
    <Screen>
      <Stack gap={space.lg}>
        <Txt muted>
          Choose what Ledgerly tells you about. Alerts appear in your notifications inbox
          {pushSupported ? ' and on this phone.' : '.'}
        </Txt>
        {pushAllowed === false ? (
          <Card>
            <Stack gap={space.md}>
              <Txt variant="label" weight="semibold">
                Notifications are off for Ledgerly
              </Txt>
              <Txt variant="caption" muted>
                Alerts still reach your inbox, but this phone won&apos;t show them. Turn notifications on in your phone&apos;s
                settings.
              </Txt>
              <Button title="Open settings" variant="secondary" size="sm" onPress={() => void Linking.openSettings()} />
            </Stack>
          </Card>
        ) : null}
        <ErrorBanner error={write.error} />
        <Card style={{ paddingVertical: space.sm }}>
          {ROWS.map((row, i) => (
            <Stack key={row.key} gap={0}>
              {i > 0 ? <Divider /> : null}
              <ToggleRow
                label={row.label}
                detail={row.detail}
                value={settings[row.key] ?? true}
                disabled={write.isPending}
                onChange={(value) => write.mutate({ path: '/me', method: 'PATCH', body: { notificationSettings: { [row.key]: value } } })}
              />
            </Stack>
          ))}
        </Card>
      </Stack>
    </Screen>
  );
}
