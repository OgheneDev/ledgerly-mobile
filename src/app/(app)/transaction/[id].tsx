import { Stack as RouterStack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { direction, kindLabel, systemCodeLabel, TransactionIcon } from '../../../components/labels';
import { DetailSkeleton } from '../../../components/skeletons';
import { Badge, Button, Card, DetailRow, Divider, ErrorBanner, ErrorState, Field, Row, Screen, SectionHeader, Sheet, Stack, Txt } from '../../../components/ui';
import { formatDate, formatTimestamp } from '../../../lib/dates';
import { formatNaira } from '../../../lib/money';
import { useAccounts, useAllocations, useTransaction, useWrite, wsPath } from '../../../lib/queries';
import { space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

const ACTIONS: Record<string, string> = {
  'transaction.created': 'Recorded',
  'transaction.posted': 'Posted',
  'transaction.edited': 'Corrected',
  'transaction.voided': 'Voided',
};

export default function TransactionDetailScreen() {
  const c = useColors();
  const router = useRouter();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const t = useTransaction(workspaceId, id);
  const accounts = useAccounts(workspaceId, 'all');
  const write = useWrite();
  const allocations = useAllocations(workspaceId);
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState('');

  if (t.isPending) return <DetailSkeleton hero="center" />;
  if (t.isError) return <ErrorState error={t.error} onRetry={() => t.refetch()} />;
  const tx = t.data;
  const d = direction(tx);
  const name = (accountId: string | null) => accounts.data?.accounts.find((a) => a.id === accountId)?.name ?? '—';
  const reconciled = tx.reconciledAccountIds.length > 0;
  const plan = allocations.data?.find((a) => a.transactionId === tx.id);
  const editable = canEdit && tx.status !== 'voided' && !reconciled && (tx.kind === 'income' || tx.kind === 'expense' || tx.kind === 'transfer');

  async function post() {
    try {
      await write.mutateAsync({ path: wsPath(workspaceId, `/transactions/${id}`), method: 'PATCH', body: { status: 'posted' } });
    } catch {
      // shown below
    }
  }

  async function confirmVoid() {
    try {
      await write.mutateAsync({ path: wsPath(workspaceId, `/transactions/${id}/void`), body: reason.trim() ? { reason: reason.trim() } : {} });
      setVoiding(false);
    } catch {
      // shown in the sheet
    }
  }

  return (
    <Screen onRefresh={() => t.refetch()}>
      <RouterStack.Screen options={{ title: kindLabel[tx.kind] }} />
      <Stack gap={space.lg}>
        <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.md }}>
          <TransactionIcon t={tx} />
          <Txt variant="display" color={tx.status === 'voided' ? c.textFaint : d === 'in' ? c.income : c.text} style={tx.status === 'voided' ? { textDecorationLine: 'line-through' } : undefined}>
            {d === 'in' ? '+' : d === 'out' ? '-' : ''}
            {formatNaira(tx.amountKobo)}
          </Txt>
          <Txt variant="heading" align="center">
            {tx.description}
          </Txt>
          <Row>
            <Badge
              label={tx.status === 'posted' ? 'Posted' : tx.status === 'pending' ? 'Pending' : 'Voided'}
              tone={tx.status === 'posted' ? 'success' : tx.status === 'pending' ? 'warning' : 'neutral'}
            />
            {reconciled ? <Badge label="Reconciled" tone="accent" /> : null}
          </Row>
        </View>

        <ErrorBanner error={!voiding ? write.error : null} />

        <Card style={{ paddingVertical: space.sm }}>
          <DetailRow label="Date" value={formatDate(tx.occurredOn)} />
          {tx.systemCode && systemCodeLabel[tx.systemCode] ? (
            <>
              <Divider />
              <DetailRow label="Type" value={systemCodeLabel[tx.systemCode]} />
            </>
          ) : null}
          <Divider />
          {tx.kind === 'transfer' ? (
            <>
              <DetailRow label="From" value={name(tx.accountId)} />
              <Divider />
              <DetailRow label="To" value={name(tx.counterAccountId)} />
            </>
          ) : (
            <DetailRow label="Account" value={name(tx.accountId)} />
          )}
          {tx.splits.length ? (
            <>
              <Divider />
              {tx.splits.length === 1 ? (
                <DetailRow label="Category" value={tx.splits[0].categoryName} />
              ) : (
                <View style={{ paddingVertical: 10, gap: 6 }}>
                  <Txt muted>Split</Txt>
                  {tx.splits.map((s) => (
                    <Row key={s.categoryId} justify="space-between">
                      <Txt variant="label">{s.categoryName}</Txt>
                      <Txt variant="label">{formatNaira(s.amountKobo)}</Txt>
                    </Row>
                  ))}
                </View>
              )}
            </>
          ) : null}
          {tx.notes ? (
            <>
              <Divider />
              <View style={{ paddingVertical: 10, gap: 4 }}>
                <Txt muted>Notes</Txt>
                <Txt>{tx.notes}</Txt>
              </View>
            </>
          ) : null}
          {tx.voidReason ? (
            <>
              <Divider />
              <DetailRow label="Void reason" value={tx.voidReason} />
            </>
          ) : null}
        </Card>

        {canEdit && tx.kind === 'income' && tx.status === 'posted' ? (
          <Button
            title={plan ? 'View income plan' : 'Plan this income'}
            variant="secondary"
            onPress={() =>
              plan
                ? router.push({ pathname: '/allocations/[id]', params: { id: plan.id } })
                : router.push({ pathname: '/allocations/apply', params: { transactionId: id } })
            }
          />
        ) : null}

        {editable ? (
          <Stack gap={space.sm}>
            {tx.status === 'pending' ? <Button title="Post now" onPress={post} loading={write.isPending} /> : null}
            <Button title="Edit" variant="secondary" onPress={() => router.push({ pathname: '/transaction/edit/[id]', params: { id } })} />
            <Button
              title={tx.status === 'pending' ? 'Cancel this transaction' : 'Void'}
              variant="danger"
              onPress={() => {
                write.reset();
                setVoiding(true);
              }}
            />
          </Stack>
        ) : null}

        {tx.history.length ? (
          <>
            <SectionHeader title="History" />
            <Card style={{ paddingVertical: space.sm }}>
              {tx.history.map((h, i) => (
                <View key={`${h.createdAt}-${i}`}>
                  {i > 0 ? <Divider /> : null}
                  <DetailRow label={ACTIONS[h.action] ?? h.action.replace(/^transaction\./, '').replace(/_/g, ' ')} value={formatTimestamp(h.createdAt)} />
                </View>
              ))}
            </Card>
          </>
        ) : null}
      </Stack>

      <Sheet visible={voiding} onClose={() => setVoiding(false)} title="Void transaction">
        <Stack style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
          <Txt muted>
            Voiding reverses this transaction in the ledger. It stays in your history, marked voided, and no longer counts towards
            balances, budgets or reports.
          </Txt>
          <ErrorBanner error={voiding ? write.error : null} />
          <Field label="Reason" value={reason} onChangeText={setReason} placeholder="Optional, e.g. Entered twice" maxLength={200} />
          <Button
            title="Void transaction"
            variant="danger"
            loading={write.isPending}
            onPress={() =>
              Alert.alert('Void this transaction?', 'This cannot be undone.', [
                { text: 'Keep it', style: 'cancel' },
                { text: 'Void', style: 'destructive', onPress: confirmVoid },
              ])
            }
          />
        </Stack>
      </Sheet>
    </Screen>
  );
}
