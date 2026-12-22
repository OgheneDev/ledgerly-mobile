import { Card, Divider, ErrorBanner, Screen, Stack, ToggleRow, Txt } from '../../../components/ui';
import { useMe, useWrite } from '../../../lib/queries';
import type { NotificationSettings } from '../../../lib/types';
import { space } from '../../../lib/theme';

const ROWS: { key: keyof NotificationSettings; label: string; detail: string }[] = [
  { key: 'budgetAlerts', label: 'Budget alerts', detail: 'When spending nears or passes a limit' },
  { key: 'billReminders', label: 'Bill reminders', detail: 'Before bills are due, and when they are overdue' },
  { key: 'paymentReminders', label: 'Expected payments', detail: "When money you're owed is due or late" },
  { key: 'goalAlerts', label: 'Savings goals', detail: 'When you reach a goal' },
];

export default function NotificationSettingsScreen() {
  const me = useMe();
  const write = useWrite();
  const settings = me.data?.preferences?.notificationSettings ?? {};

  return (
    <Screen>
      <Stack gap={space.lg}>
        <Txt muted>Choose what Ledgerly tells you about. Alerts appear in your notifications inbox.</Txt>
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
