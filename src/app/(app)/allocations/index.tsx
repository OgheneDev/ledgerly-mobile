import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import { DetailSkeleton } from '../../../components/skeletons';
import { Badge, Button, Card, Divider, Empty, ErrorState, ListItem, Money, ProgressBar, Screen, SectionHeader, Stack, Txt } from '../../../components/ui';
import { formatDate } from '../../../lib/dates';
import { formatNaira, ratio, toBig, toInput } from '../../../lib/money';
import { useAllocations, useAllocationTemplates, useTransactions } from '../../../lib/queries';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function Allocations() {
  const router = useRouter();
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const templates = useAllocationTemplates(workspaceId);
  const allocations = useAllocations(workspaceId);
  const income = useTransactions(workspaceId, { kind: 'income', status: 'posted' });

  const unplanned = useMemo(() => {
    const planned = new Set((allocations.data ?? []).map((a) => a.transactionId));
    return (income.data?.pages[0]?.items ?? []).filter((t) => !planned.has(t.id)).slice(0, 5);
  }, [allocations.data, income.data]);

  if (templates.isPending || allocations.isPending) return <DetailSkeleton progress rows={0} list={3} />;
  if (templates.isError) return <ErrorState error={templates.error} onRetry={() => templates.refetch()} />;
  if (allocations.isError) return <ErrorState error={allocations.error} onRetry={() => allocations.refetch()} />;

  return (
    <Screen
      onRefresh={() => Promise.all([templates.refetch(), allocations.refetch(), income.refetch()])}
    >
      <Stack gap={space.md}>
        <Txt muted>
          Decide how each payment you receive should be divided: tax, savings, bills, spending. A plan doesn’t move money. Lines linked
          to an account can be moved in one tap when you’re ready.
        </Txt>

        {canEdit && unplanned.length ? (
          <>
            <SectionHeader title="Income to plan" />
            <Card padded={false}>
              {unplanned.map((t, i) => (
                <View key={t.id}>
                  {i > 0 ? <Divider /> : null}
                  <ListItem
                    title={t.description}
                    subtitle={formatDate(t.occurredOn)}
                    right={<Money value={t.amountKobo} tone="income" />}
                    onPress={() => router.push({ pathname: '/allocations/apply', params: { transactionId: t.id } })}
                    chevron
                  />
                </View>
              ))}
            </Card>
          </>
        ) : null}

        <SectionHeader title="Planned income" />
        {allocations.data.length ? (
          <Stack gap={space.sm}>
            {allocations.data.map((a) => {
              const left = toBig(a.unallocatedKobo);
              const moved = a.items.filter((i) => i.transferred).length;
              const movable = a.items.filter((i) => i.accountId).length;
              return (
                <Card key={a.id} onPress={() => router.push({ pathname: '/allocations/[id]', params: { id: a.id } })}>
                  <Txt variant="label">{a.description}</Txt>
                  <Txt variant="caption" muted>
                    {formatDate(a.occurredOn)} · {formatNaira(a.incomeKobo)}
                  </Txt>
                  <View style={{ marginVertical: 8 }}>
                    <ProgressBar value={ratio(a.allocatedKobo, a.incomeKobo)} tone="accent" />
                  </View>
                  <Txt variant="caption" muted>
                    {left > 0n ? `${formatNaira(left)} not yet planned` : 'Fully planned'}
                    {movable ? ` · ${moved} of ${movable} moved` : ''}
                  </Txt>
                </Card>
              );
            })}
          </Stack>
        ) : (
          <Card>
            <Empty illustration="split" title="No income planned yet" body="Open any income you've received and choose Plan this income." />
          </Card>
        )}

        <SectionHeader title="Templates" action={canEdit ? 'New' : undefined} onAction={() => router.push('/allocations/template')} />
        {templates.data.length ? (
          <Card padded={false}>
            {templates.data.map((t, i) => (
              <View key={t.id}>
                {i > 0 ? <Divider /> : null}
                <ListItem
                  title={t.name}
                  subtitle={t.items
                    .map((it) => (it.method === 'percent' ? `${it.name} ${toInput(it.basisPoints ?? 0)}%` : `${it.name} ${formatNaira(it.amountKobo ?? 0, { whole: true })}`))
                    .join(' · ')}
                  onPress={canEdit ? () => router.push({ pathname: '/allocations/template', params: { id: t.id } }) : undefined}
                  right={<Badge label={`${t.items.length} lines`} />}
                  chevron={canEdit}
                />
              </View>
            ))}
          </Card>
        ) : (
          <Card>
            <Empty illustration="split"
              title="No templates"
              body="Save a split you use often, like 20% tax, 30% savings and the rest for spending."
              action={canEdit ? 'Create a template' : undefined}
              onAction={() => router.push('/allocations/template')}
            />
          </Card>
        )}
        {canEdit && templates.data.length ? (
          <Button title="New template" variant="secondary" onPress={() => router.push('/allocations/template')} />
        ) : null}
      </Stack>
    </Screen>
  );
}
