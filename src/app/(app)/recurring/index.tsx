import { useRouter } from 'expo-router';
import { Repeat } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { frequencyLabel } from '../../../components/labels';
import { ListCardSkeleton } from '../../../components/skeletons';
import { ActionSheet, Badge, Button, Card, Divider, Empty, ErrorBanner, ErrorState, IconBadge, ListItem, Money, Screen, Stack, Txt } from '../../../components/ui';
import { formatDate, todayIn } from '../../../lib/dates';
import { useAccounts, useRecurringRules, useWrite, wsPath } from '../../../lib/queries';
import type { RecurringRule } from '../../../lib/types';
import { space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

const KIND = { income: 'Income', expense: 'Expense', transfer: 'Transfer' };

export default function RecurringRules() {
  const c = useColors();
  const router = useRouter();
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const rules = useRecurringRules(workspaceId);
  const accounts = useAccounts(workspaceId, 'all');
  const write = useWrite();
  const [managing, setManaging] = useState<RecurringRule | null>(null);

  if (rules.isError) return <ErrorState error={rules.error} onRetry={() => rules.refetch()} />;
  const name = (id: string | null) => accounts.data?.accounts.find((a) => a.id === id)?.name ?? '—';
  const active = rules.data?.filter((r) => r.status !== 'ended');
  const ended = rules.data?.filter((r) => r.status === 'ended') ?? [];

  const set = (rule: RecurringRule, body: Record<string, unknown>) =>
    write.mutate({ path: wsPath(workspaceId, `/recurring-rules/${rule.id}`), method: 'PATCH', body });

  const row = (r: RecurringRule, i: number) => (
    <View key={r.id}>
      {i > 0 ? <Divider inset={66} /> : null}
      <ListItem
        icon={
          <IconBadge tone={r.kind === 'income' ? 'income' : r.kind === 'transfer' ? 'accent' : 'expense'}>
            <Repeat size={18} color={r.kind === 'income' ? c.income : r.kind === 'transfer' ? c.text : c.expense} />
          </IconBadge>
        }
        title={r.description}
        subtitle={[
          frequencyLabel[r.frequency],
          r.kind === 'transfer' ? `${name(r.accountId)} → ${name(r.counterAccountId)}` : name(r.accountId),
          r.status === 'active' ? `next ${r.nextRunOn === today ? 'today' : formatDate(r.nextRunOn)}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
        onPress={canEdit && r.status !== 'ended' ? () => setManaging(r) : undefined}
        right={
          <View style={{ alignItems: 'flex-end', gap: 3 }}>
            <Money value={r.amountKobo} />
            {r.status === 'paused' ? (
              <Badge label="Paused" />
            ) : r.status === 'ended' ? (
              <Badge label="Ended" />
            ) : r.lastError ? (
              <Badge label="Needs attention" tone="danger" />
            ) : (
              <Badge label={r.autoPost ? 'Automatic' : 'You confirm'} tone={r.autoPost ? 'success' : 'neutral'} />
            )}
          </View>
        }
      />
      {r.lastError && r.status !== 'ended' ? (
        <Txt variant="caption" color={c.danger} style={{ paddingHorizontal: space.lg, paddingBottom: space.md, marginLeft: 50 }}>
          {r.lastError}
        </Txt>
      ) : null}
    </View>
  );

  return (
    <Screen
      onRefresh={() => rules.refetch()}
      footer={canEdit ? <Button title="New recurring transaction" onPress={() => router.push('/recurring/new')} /> : undefined}
    >
      <Stack gap={space.lg}>
        <Txt muted>
          Salary, rent, subscriptions: Ledgerly records them on schedule. By default each one waits as pending until you confirm it; switch
          a rule to automatic to post them straight away.
        </Txt>
        <ErrorBanner error={write.error} />
        {active ? (
          <Card padded={false}>{active.length ? active.map(row) : <Empty illustration="repeat" title="No recurring transactions" />}</Card>
        ) : (
          <ListCardSkeleton />
        )}
        {ended.length ? (
          <>
            <Txt variant="caption" muted>
              Ended
            </Txt>
            <Card padded={false}>{ended.map(row)}</Card>
          </>
        ) : null}
      </Stack>
      {managing ? (
        <ActionSheet
          visible
          title={managing.description}
          message={`${KIND[managing.kind]} · ${frequencyLabel[managing.frequency]} · next on ${formatDate(managing.nextRunOn)}`}
          onClose={() => setManaging(null)}
          actions={[
            managing.status === 'active'
              ? { label: 'Pause', onPress: () => set(managing, { status: 'paused' }) }
              : { label: 'Resume', onPress: () => set(managing, { status: 'active' }) },
            managing.autoPost
              ? { label: 'Let me confirm each one', detail: 'New ones arrive as pending', onPress: () => set(managing, { autoPost: false }) }
              : { label: 'Record automatically', detail: 'New ones are posted on their date', onPress: () => set(managing, { autoPost: true }) },
            {
              label: 'End this rule',
              destructive: true,
              onPress: () => {
                const rule = managing;
                setTimeout(
                  () =>
                    Alert.alert('End this rule?', "No more transactions will be created. Ones already recorded aren't affected.", [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'End it', style: 'destructive', onPress: () => set(rule, { status: 'ended' }) },
                    ]),
                  400,
                );
              },
            },
          ]}
        />
      ) : null}
    </Screen>
  );
}
