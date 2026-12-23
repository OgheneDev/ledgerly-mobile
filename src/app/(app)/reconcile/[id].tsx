import { useQueryClient } from '@tanstack/react-query';
import { Stack as RouterStack, useLocalSearchParams, useRouter } from 'expo-router';
import { Square, SquareCheck } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DetailSkeleton } from '../../../components/skeletons';
import { Badge, Button, Card, ErrorBanner, ErrorState, Money, Row, Stack, Txt } from '../../../components/ui';
import { api } from '../../../lib/api';
import { formatDate, formatShortDate } from '../../../lib/dates';
import { formatNaira, toBig } from '../../../lib/money';
import { useAccount, useReconciliation, useReconciliations, wsKey, wsPath } from '../../../lib/queries';
import type { Reconciliation } from '../../../lib/types';
import { radius, space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function ReconcileScreen() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const session = useReconciliation(workspaceId, id);
  const account = useAccount(workspaceId, session.data?.accountId ?? '');
  const history = useReconciliations(workspaceId, session.data?.accountId ?? '');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  // Toggles are sent in order, each with the full set, so fast taps can't race.
  const queue = useRef(Promise.resolve());

  if (session.isPending) return <DetailSkeleton rows={0} list={6} />;
  if (session.isError) return <ErrorState error={session.error} onRetry={() => session.refetch()} />;
  const s = session.data;
  const open = s.status === 'open' && canEdit;
  const difference = toBig(s.differenceKobo);
  const latestCompleted = history.data?.find((h) => h.status === 'completed');
  const key = wsKey(workspaceId, 'reconciliation', id);

  function toggle(transactionId: string) {
    const current = queryClient.getQueryData<Reconciliation>(key) ?? s;
    const next = current.transactions.map((t) => (t.id === transactionId ? { ...t, cleared: !t.cleared } : t));
    queryClient.setQueryData(key, { ...current, transactions: next });
    const ids = next.filter((t) => t.cleared).map((t) => t.id);
    queue.current = queue.current.then(async () => {
      try {
        const updated = await api<Reconciliation>(wsPath(workspaceId, `/reconciliations/${id}/cleared`), {
          method: 'PUT',
          body: { transactionIds: ids },
        });
        queryClient.setQueryData(key, updated);
        setError(null);
      } catch (e) {
        setError(e);
        void session.refetch();
      }
    });
  }

  async function run(path: string, body?: unknown) {
    setBusy(true);
    setError(null);
    try {
      await queue.current;
      await api(wsPath(workspaceId, `/reconciliations/${id}/${path}`), { method: 'POST', body });
      await queryClient.invalidateQueries({ queryKey: ['ws', workspaceId] });
      return true;
    } catch (e) {
      setError(e);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function complete() {
    if (difference === 0n) {
      void run('complete', { adjust: false }).then((ok) => ok && Alert.alert('Reconciled', 'These transactions are now locked.'));
      return;
    }
    Alert.alert(
      'Balances still differ',
      `Ledgerly is ${formatNaira(difference < 0n ? -difference : difference)} ${difference > 0n ? 'below' : 'above'} the statement. You can keep ticking transactions, or record an adjustment for the difference and finish.`,
      [
        { text: 'Keep checking', style: 'cancel' },
        { text: 'Record adjustment', style: 'destructive', onPress: () => void run('complete', { adjust: true }) },
      ],
    );
  }

  const header = (
    <Stack gap={space.md} style={{ padding: space.lg, paddingBottom: space.sm }}>
      <RouterStack.Screen options={{ title: account.data?.name ? `Reconcile ${account.data.name}` : 'Reconcile' }} />
      <Card>
        <Row justify="space-between">
          <Txt variant="caption" muted>
            Statement of {formatDate(s.statementDate)}
          </Txt>
          <Badge
            label={s.status === 'open' ? 'In progress' : s.status === 'completed' ? 'Reconciled' : 'Cancelled'}
            tone={s.status === 'completed' ? 'success' : s.status === 'open' ? 'warning' : 'neutral'}
          />
        </Row>
        <Row style={{ marginTop: space.md }} gap={space.lg}>
          <View style={{ flex: 1 }}>
            <Txt variant="caption" muted>
              Statement
            </Txt>
            <Money value={s.statementBalanceKobo} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="caption" muted>
              Ticked off
            </Txt>
            <Money value={s.clearedBalanceKobo} />
          </View>
        </Row>
        <View
          style={{
            marginTop: space.md,
            padding: space.md,
            borderRadius: radius.md,
            backgroundColor: difference === 0n ? c.incomeSoft : c.warningSoft,
          }}
        >
          <Txt variant="caption" color={difference === 0n ? c.income : c.warning}>
            {difference === 0n ? 'Balanced' : 'Difference'}
          </Txt>
          <Txt variant="title" color={difference === 0n ? c.primary : c.warning}>
            {formatNaira(difference)}
          </Txt>
        </View>
      </Card>
      <ErrorBanner error={error} />
      {open ? (
        <Txt variant="caption" muted>
          Tick each transaction that appears on the statement. Pending and later-dated ones aren’t listed.
        </Txt>
      ) : null}
    </Stack>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <FlatList
        data={s.transactions}
        keyExtractor={(t) => t.id}
        ListHeaderComponent={header}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: space.xl }}
        renderItem={({ item: t }) => {
          const Check = t.cleared ? SquareCheck : Square;
          const amount = toBig(t.effectKobo);
          return (
            <Pressable
              onPress={open ? () => toggle(t.id) : undefined}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: t.cleared, disabled: !open }}
              style={{
                marginHorizontal: space.lg,
                marginBottom: space.sm,
                padding: space.md,
                borderRadius: radius.md,
                backgroundColor: c.surface,
                borderWidth: 0.5,
                borderColor: t.cleared ? c.primary : c.border,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
              }}
            >
              <Check size={22} color={t.cleared ? c.primary : c.textMuted} />
              <View style={{ flex: 1 }}>
                <Txt variant="label" numberOfLines={1}>
                  {t.description}
                </Txt>
                <Txt variant="caption" muted>
                  {formatShortDate(t.occurredOn)}
                </Txt>
              </View>
              <Txt variant="label" weight="semibold" color={amount > 0n ? c.income : c.text}>
                {amount > 0n ? '+' : ''}
                {formatNaira(amount)}
              </Txt>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <Txt muted align="center" style={{ padding: space.xl }}>
            No posted transactions to check up to this date.
          </Txt>
        }
      />
      {canEdit && s.status !== 'cancelled' ? (
        <View style={{ padding: space.lg, paddingBottom: space.lg + insets.bottom, borderTopWidth: 0.5, borderTopColor: c.border, gap: space.sm }}>
          {s.status === 'open' ? (
            <>
              <Button title="Finish reconciling" onPress={complete} loading={busy} />
              <Button
                title="Cancel"
                variant="ghost"
                onPress={() =>
                  Alert.alert('Cancel this reconciliation?', 'Your ticks are discarded. Nothing else changes.', [
                    { text: 'Keep going', style: 'cancel' },
                    { text: 'Cancel it', style: 'destructive', onPress: () => void run('cancel').then((ok) => ok && router.back()) },
                  ])
                }
              />
            </>
          ) : latestCompleted?.id === s.id ? (
            <Button
              title="Reopen to correct a mistake"
              variant="secondary"
              loading={busy}
              onPress={() =>
                Alert.alert('Reopen this reconciliation?', 'Its transactions are unlocked until you finish it again.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Reopen', onPress: () => void run('reopen') },
                ])
              }
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
