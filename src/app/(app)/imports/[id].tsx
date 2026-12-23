import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Square, SquareCheck } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DetailSkeleton } from '../../../components/skeletons';
import { Badge, Button, Card, Chip, ErrorBanner, ErrorState, Row, SelectField, Sheet, Stack, Txt } from '../../../components/ui';
import { api } from '../../../lib/api';
import { formatDate } from '../../../lib/dates';
import { formatNaira, toBig } from '../../../lib/money';
import { useAccounts, useCategories, useIdempotencyKey, useImport, wsKey, wsPath } from '../../../lib/queries';
import type { ImportBatch, ImportRow } from '../../../lib/types';
import { radius, space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

type Filter = 'all' | 'included' | 'duplicate' | 'invalid';

export default function ReviewImport() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const batch = useImport(workspaceId, id);
  const accounts = useAccounts(workspaceId, 'all');
  const income = useCategories(workspaceId, 'income');
  const expense = useCategories(workspaceId, 'expense');
  const idem = useIdempotencyKey();

  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [editing, setEditing] = useState<ImportRow | null>(null);

  const rows = useMemo(() => {
    const list = batch.data?.rows ?? [];
    if (filter === 'included') return list.filter((r) => r.included);
    if (filter === 'duplicate') return list.filter((r) => r.status === 'duplicate');
    if (filter === 'invalid') return list.filter((r) => r.status === 'invalid');
    return list;
  }, [batch.data, filter]);

  const totals = useMemo(() => {
    let inKobo = 0n;
    let outKobo = 0n;
    for (const r of batch.data?.rows ?? []) {
      if (!r.included || !r.amountKobo) continue;
      if (r.kind === 'income') inKobo += toBig(r.amountKobo);
      else outKobo += toBig(r.amountKobo);
    }
    return { inKobo, outKobo };
  }, [batch.data]);

  if (batch.isPending) return <DetailSkeleton rows={0} list={6} />;
  if (batch.isError) return <ErrorState error={batch.error} onRetry={() => batch.refetch()} />;
  const b = batch.data;
  const reviewing = b.status === 'review' && canEdit;
  const categoryName = (row: ImportRow) =>
    [...(income.data ?? []), ...(expense.data ?? [])].find((x) => x.id === row.categoryId)?.name;

  async function editRows(body: { rowIds: string[]; included?: boolean; categoryId?: string | null }) {
    setError(null);
    try {
      const updated = await api<ImportBatch>(wsPath(workspaceId, `/imports/${id}/rows`), { method: 'PATCH', body });
      queryClient.setQueryData(wsKey(workspaceId, 'import', id), updated);
    } catch (e) {
      setError(e);
    }
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ imported: number }>(wsPath(workspaceId, `/imports/${id}/confirm`), {
        method: 'POST',
        idempotencyKey: idem.get(),
      });
      idem.reset();
      await queryClient.invalidateQueries({ queryKey: ['ws', workspaceId] });
      Alert.alert('Import complete', `${result.imported} transactions recorded.`);
      router.back();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    Alert.alert('Cancel this import?', 'Nothing from this file will be recorded.', [
      { text: 'Keep reviewing', style: 'cancel' },
      {
        text: 'Cancel import',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(wsPath(workspaceId, `/imports/${id}/cancel`), { method: 'POST' });
            await queryClient.invalidateQueries({ queryKey: ['ws', workspaceId, 'imports'] });
            router.back();
          } catch (e) {
            setError(e);
          }
        },
      },
    ]);
  }

  const selectable = b.rows.filter((r) => r.status !== 'invalid');
  const header = (
    <Stack gap={space.md} style={{ padding: space.lg, paddingBottom: space.sm }}>
      <Card>
        <Txt variant="label">{b.fileName}</Txt>
        <Txt variant="caption" muted>
          Into {accounts.data?.accounts.find((a) => a.id === b.accountId)?.name ?? 'account'}
        </Txt>
        <Row style={{ marginTop: space.md }} gap={space.lg}>
          <Stat label="Selected" value={`${b.summary.included} of ${b.summary.rows}`} />
          <Stat label="Money in" value={formatNaira(totals.inKobo, { whole: true })} color={c.income} />
          <Stat label="Money out" value={formatNaira(totals.outKobo, { whole: true })} />
        </Row>
        {b.status !== 'review' ? (
          <View style={{ marginTop: space.sm }}>
            <Badge label={b.status === 'confirmed' ? 'Imported' : 'Cancelled'} tone={b.status === 'confirmed' ? 'success' : 'neutral'} />
          </View>
        ) : null}
      </Card>
      <ErrorBanner error={error} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg }}>
        <Row style={{ paddingHorizontal: space.lg }}>
          <Chip label={`All ${b.summary.rows}`} selected={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label={`Selected ${b.summary.included}`} selected={filter === 'included'} onPress={() => setFilter('included')} />
          <Chip label={`Possible duplicates ${b.summary.duplicates}`} selected={filter === 'duplicate'} onPress={() => setFilter('duplicate')} />
          <Chip label={`Can't import ${b.summary.invalid}`} selected={filter === 'invalid'} onPress={() => setFilter('invalid')} />
        </Row>
      </ScrollView>
      {reviewing ? (
        <Row>
          <Button title="Select all" size="sm" variant="secondary" style={{ flex: 1 }} onPress={() => editRows({ rowIds: selectable.map((r) => r.id), included: true })} disabled={!selectable.length} />
          <Button title="Select none" size="sm" variant="secondary" style={{ flex: 1 }} onPress={() => editRows({ rowIds: selectable.map((r) => r.id), included: false })} disabled={!selectable.length} />
        </Row>
      ) : null}
    </Stack>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={header}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: space.xl }}
        initialNumToRender={20}
        renderItem={({ item: r }) => (
          <RowCard
            row={r}
            category={categoryName(r)}
            editable={reviewing}
            onToggle={() => editRows({ rowIds: [r.id], included: !r.included })}
            onPress={() => reviewing && r.status !== 'invalid' && setEditing(r)}
          />
        )}
        ListEmptyComponent={
          <Txt muted align="center" style={{ padding: space.xl }}>
            No rows here.
          </Txt>
        }
      />
      {reviewing ? (
        <View style={{ padding: space.lg, paddingBottom: space.lg + insets.bottom, borderTopWidth: 0.5, borderTopColor: c.border, gap: space.sm }}>
          <Button title={`Import ${b.summary.included} transactions`} onPress={confirm} loading={busy} disabled={!b.summary.included} />
          <Button title="Cancel import" variant="ghost" onPress={cancel} />
        </View>
      ) : null}
      {editing ? (
        <Sheet visible onClose={() => setEditing(null)} title={editing.description ?? 'Row'}>
          <Stack gap={space.md} style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
            <SelectField
              label={`Category (${editing.kind === 'income' ? 'income' : 'expense'})`}
              value={editing.categoryId}
              options={((editing.kind === 'income' ? income.data : expense.data) ?? []).map((x) => ({ value: x.id, label: x.name }))}
              onChange={async (value) => {
                await editRows({ rowIds: [editing.id], categoryId: value || null });
                setEditing(null);
              }}
              placeholder="Uncategorized"
              allowClear
            />
            {editing.status === 'duplicate' ? (
              <Txt variant="caption" muted>
                {editing.errors.join(' ')} Select it anyway if it really is a separate transaction.
              </Txt>
            ) : null}
          </Stack>
        </Sheet>
      ) : null}
    </View>
  );
}

function RowCard({
  row,
  category,
  editable,
  onToggle,
  onPress,
}: {
  row: ImportRow;
  category?: string;
  editable: boolean;
  onToggle: () => void;
  onPress: () => void;
}) {
  const c = useColors();
  const invalid = row.status === 'invalid';
  const Check = row.included ? SquareCheck : Square;
  return (
    <Pressable
      onPress={onPress}
      style={{
        marginHorizontal: space.lg,
        marginBottom: space.sm,
        padding: space.md,
        borderRadius: radius.md,
        backgroundColor: c.surface,
        borderWidth: 0.5,
        borderColor: row.status === 'duplicate' ? c.warning : invalid ? c.danger : c.border,
        flexDirection: 'row',
        gap: space.md,
        opacity: row.included || invalid ? 1 : 0.6,
      }}
    >
      <Pressable
        onPress={editable && !invalid ? onToggle : undefined}
        hitSlop={10}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: row.included, disabled: !editable || invalid }}
        style={{ paddingTop: 2 }}
      >
        <Check size={22} color={invalid ? c.textFaint : row.included ? c.primary : c.textMuted} />
      </Pressable>
      <View style={{ flex: 1, gap: 2 }}>
        <Row justify="space-between" align="flex-start">
          <Txt variant="label" numberOfLines={2} style={{ flex: 1 }}>
            {row.description ?? Object.values(row.raw).join(' · ')}
          </Txt>
          {row.amountKobo ? (
            <Txt variant="label" weight="semibold" color={row.kind === 'income' ? c.income : c.text}>
              {row.kind === 'income' ? '+' : '-'}
              {formatNaira(row.amountKobo)}
            </Txt>
          ) : null}
        </Row>
        <Txt variant="caption" muted>
          Row {row.rowNumber}
          {row.occurredOn ? ` · ${formatDate(row.occurredOn)}` : ''}
          {category ? ` · ${category}` : ''}
        </Txt>
        {row.errors.length ? (
          <Txt variant="caption" color={invalid ? c.danger : c.warning}>
            {row.errors.join(' · ')}
          </Txt>
        ) : null}
        {row.transactionId ? <Badge label="Recorded" tone="success" /> : null}
      </View>
    </Pressable>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Txt variant="caption" muted>
        {label}
      </Txt>
      <Txt variant="label" weight="semibold" color={color} numberOfLines={1}>
        {value}
      </Txt>
    </View>
  );
}
