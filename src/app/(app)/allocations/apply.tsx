import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { AllocationLines, buildLines, newLine, type AllocationLine } from '../../../components/allocation-lines';
import { DetailSkeleton } from '../../../components/skeletons';
import { Button, Card, ErrorBanner, ErrorState, Money, Screen, SectionHeader, Segmented, Stack, Txt } from '../../../components/ui';
import { formatDate } from '../../../lib/dates';
import { formatNaira, toInput } from '../../../lib/money';
import { useAllocationTemplates, useTransaction, useWrite, wsPath } from '../../../lib/queries';
import type { Allocation } from '../../../lib/types';
import { space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function ApplyAllocation() {
  const c = useColors();
  const router = useRouter();
  const { transactionId = '' } = useLocalSearchParams<{ transactionId: string }>();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const income = useTransaction(workspaceId, transactionId);
  const templates = useAllocationTemplates(workspaceId);
  const write = useWrite<Allocation>();
  const [mode, setMode] = useState<'template' | 'manual'>('template');
  const [lines, setLines] = useState<AllocationLine[]>([newLine('fixed')]);
  const [touched, setTouched] = useState(false);

  if (income.isPending || templates.isPending) return <DetailSkeleton rows={0} list={3} />;
  if (income.isError) return <ErrorState error={income.error} onRetry={() => income.refetch()} />;
  const t = income.data;
  const built = buildLines(lines, false);
  const hasTemplates = (templates.data ?? []).length > 0;
  const current = hasTemplates ? mode : 'manual';

  async function apply(body: Record<string, unknown>) {
    try {
      const allocation = await write.mutateAsync({ path: wsPath(workspaceId, '/allocations/apply'), body: { transactionId, ...body } });
      router.replace({ pathname: '/allocations/[id]', params: { id: allocation.id } });
    } catch {
      // shown in the banner
    }
  }

  return (
    <Screen
      footer={
        current === 'manual' ? (
          <Button
            title="Save plan"
            loading={write.isPending}
            onPress={() => {
              setTouched(true);
              if (built.items && !built.error) void apply({ items: built.items });
            }}
          />
        ) : undefined
      }
    >
      <Stack gap={space.lg}>
        <Card>
          <Txt variant="caption" muted>
            {formatDate(t.occurredOn)}
          </Txt>
          <Txt variant="label">{t.description}</Txt>
          <Money value={t.amountKobo} variant="title" tone="income" />
        </Card>
        <ErrorBanner error={write.error} />
        {hasTemplates ? (
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'template', label: 'Use a template' },
              { value: 'manual', label: 'Plan it myself' },
            ]}
          />
        ) : null}
        {current === 'template' ? (
          <Stack gap={space.sm}>
            {templates.data!.map((tpl) => (
              <Card key={tpl.id} onPress={() => apply({ templateId: tpl.id })}>
                <Txt variant="label">{tpl.name}</Txt>
                <Txt variant="caption" muted>
                  {tpl.items
                    .map((it) => (it.method === 'percent' ? `${it.name} ${toInput(it.basisPoints ?? 0)}%` : `${it.name} ${formatNaira(it.amountKobo ?? 0, { whole: true })}`))
                    .join(' · ')}
                </Txt>
              </Card>
            ))}
            <Txt variant="caption" faint>
              Tap a template to apply it. You can adjust the amounts afterwards.
            </Txt>
          </Stack>
        ) : (
          <>
            <SectionHeader title="How to divide it" />
            <AllocationLines workspaceId={workspaceId} lines={lines} onChange={setLines} allowPercent={false} incomeKobo={Number(t.amountKobo)} />
            {touched && built.error ? (
              <Txt variant="caption" color={c.danger}>
                {built.error}
              </Txt>
            ) : built.fixedTotal > Number(t.amountKobo) ? (
              <Txt variant="caption" color={c.danger}>
                That’s more than the payment.
              </Txt>
            ) : null}
          </>
        )}
      </Stack>
    </Screen>
  );
}
