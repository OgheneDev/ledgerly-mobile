import { Stack as RouterStack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { accountTypeLabel, accountTypeOptions, AccountIcon } from '../../../components/labels';
import { TransactionRow } from '../../../components/transaction-row';
import {
  Badge,
  Button,
  Card,
  DetailRow,
  Divider,
  Empty,
  ErrorBanner,
  ErrorState,
  Field,
  ListItem,
  Loading,
  Money,
  MoneyField,
  Row,
  Screen,
  SectionHeader,
  SelectField,
  Sheet,
  Stack,
  Txt,
} from '../../../components/ui';
import { formatDate } from '../../../lib/dates';
import { maskNaira, parseSignedNaira, toInput } from '../../../lib/money';
import { useAccount, useAccounts, useReconciliations, useTransactions, useWrite, wsPath } from '../../../lib/queries';
import type { AccountType } from '../../../lib/types';
import { space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function AccountDetail() {
  const c = useColors();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const account = useAccount(workspaceId, id);
  const all = useAccounts(workspaceId, 'all');
  const history = useTransactions(workspaceId, { accountId: id });
  const router = useRouter();
  const reconciliations = useReconciliations(workspaceId, id);
  const write = useWrite();
  const [editing, setEditing] = useState(false);

  const items = useMemo(() => history.data?.pages.flatMap((p) => p.items) ?? [], [history.data]);

  if (account.isPending) return <Loading />;
  if (account.isError) return <ErrorState error={account.error} onRetry={() => account.refetch()} />;
  const a = account.data;
  const archived = a.status === 'archived';
  const accountName = (accountId: string) => all.data?.accounts.find((x) => x.id === accountId)?.name;
  const openSession = reconciliations.data?.find((r) => r.status === 'open');
  const pastSessions = (reconciliations.data ?? []).filter((r) => r.status === 'completed');

  function toggleArchive() {
    const action = archived ? 'restore' : 'archive';
    Alert.alert(
      archived ? 'Restore account?' : 'Archive account?',
      archived
        ? 'It will show in lists and totals again.'
        : 'It will be hidden from lists and totals. Its history and balance are kept, and net worth still counts it.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: archived ? 'Restore' : 'Archive',
          style: archived ? 'default' : 'destructive',
          onPress: () => write.mutate({ path: wsPath(workspaceId, `/accounts/${id}/${action}`) }),
        },
      ],
    );
  }

  return (
    <Screen refreshing={account.isRefetching} onRefresh={() => Promise.all([account.refetch(), history.refetch()])}>
      <RouterStack.Screen options={{ title: a.name }} />
      <Stack gap={space.lg}>
        <Card>
          <Row gap={space.md}>
            <AccountIcon type={a.accountType} />
            <View style={{ flex: 1 }}>
              <Txt variant="label">{a.name}</Txt>
              <Txt variant="caption" muted>
                {[accountTypeLabel[a.accountType], a.institution].filter(Boolean).join(' · ')}
              </Txt>
            </View>
            {archived ? <Badge label="Archived" /> : null}
          </Row>
          <Txt variant="overline" muted style={{ marginTop: space.lg }}>
            Balance
          </Txt>
          <Money value={a.balanceKobo} variant="display" tone="auto" />
        </Card>

        <ErrorBanner error={write.error} />

        <Card style={{ paddingVertical: space.sm }}>
          <DetailRow label="Opening balance">
            <Money value={a.openingBalanceKobo} />
          </DetailRow>
          <Divider />
          <DetailRow label="As of" value={formatDate(a.openingBalanceDate)} />
          <Divider />
          <DetailRow label="Last reconciled" value={a.lastReconciledAt ? formatDate(a.lastReconciledAt.slice(0, 10)) : 'Never'} />
        </Card>

        {canEdit ? (
          <Row>
            {!archived ? <Button title="Edit" variant="secondary" style={{ flex: 1 }} onPress={() => setEditing(true)} /> : null}
            <Button title={archived ? 'Restore' : 'Archive'} variant={archived ? 'secondary' : 'danger'} style={{ flex: 1 }} onPress={toggleArchive} loading={write.isPending} />
          </Row>
        ) : null}

        {canEdit && !archived ? (
          <Row>
            <Button
              title={openSession ? 'Continue reconciling' : 'Reconcile'}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() =>
                openSession
                  ? router.push({ pathname: '/reconcile/[id]', params: { id: openSession.id } })
                  : router.push({ pathname: '/reconcile/new', params: { accountId: id } })
              }
            />
            <Button title="Import CSV" variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/imports/new', params: { accountId: id } })} />
          </Row>
        ) : null}

        {pastSessions.length ? (
          <>
            <SectionHeader title="Reconciliations" />
            <Card padded={false}>
              {pastSessions.slice(0, 5).map((r, i) => (
                <View key={r.id}>
                  {i > 0 ? <Divider /> : null}
                  <ListItem
                    title={`Statement of ${formatDate(r.statementDate)}`}
                    subtitle="Reconciled"
                    onPress={() => router.push({ pathname: '/reconcile/[id]', params: { id: r.id } })}
                    right={<Money value={r.statementBalanceKobo} />}
                    chevron
                  />
                </View>
              ))}
            </Card>
          </>
        ) : null}

        <SectionHeader title="Transactions" />
        <Card padded={false}>
          {history.isPending ? (
            <ActivityIndicator color={c.primary} style={{ margin: space.lg }} />
          ) : items.length ? (
            items.map((t, i) => (
              <View key={t.id}>
                {i > 0 ? <Divider inset={66} /> : null}
                <TransactionRow t={t} accountName={accountName} />
              </View>
            ))
          ) : (
            <Empty illustration="receipt" title="No transactions yet" />
          )}
        </Card>
        {history.hasNextPage ? (
          <Button title="Load more" variant="ghost" onPress={() => history.fetchNextPage()} loading={history.isFetchingNextPage} />
        ) : null}
      </Stack>

      {editing ? (
        <EditAccount
          workspaceId={workspaceId}
          id={id}
          initial={{ name: a.name, accountType: a.accountType, institution: a.institution ?? '', opening: toInput(a.openingBalanceKobo) }}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </Screen>
  );
}

function EditAccount({
  workspaceId,
  id,
  initial,
  onClose,
}: {
  workspaceId: string;
  id: string;
  initial: { name: string; accountType: AccountType; institution: string; opening: string };
  onClose: () => void;
}) {
  const write = useWrite();
  const [name, setName] = useState(initial.name);
  const [accountType, setAccountType] = useState(initial.accountType);
  const [institution, setInstitution] = useState(initial.institution);
  const [opening, setOpening] = useState(initial.opening.startsWith('-') ? `-${maskNaira(initial.opening)}` : maskNaira(initial.opening));

  async function save() {
    const body: Record<string, unknown> = {};
    if (name.trim() && name.trim() !== initial.name) body.name = name.trim();
    if (accountType !== initial.accountType) body.accountType = accountType;
    if (institution.trim() !== initial.institution) body.institution = institution.trim() || null;
    const parsed = parseSignedNaira(opening || '0');
    if (parsed === null) return;
    if (String(parsed) !== String(parseSignedNaira(initial.opening || '0'))) body.openingBalanceKobo = parsed;
    if (!Object.keys(body).length) return onClose();
    try {
      await write.mutateAsync({ path: wsPath(workspaceId, `/accounts/${id}`), method: 'PATCH', body });
      onClose();
    } catch {
      // shown below
    }
  }

  return (
    <Sheet visible onClose={onClose} title="Edit account">
      <Stack gap={space.md} style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
        <ErrorBanner error={write.error} />
        <Field label="Name" value={name} onChangeText={setName} />
        <SelectField label="Type" value={accountType} options={accountTypeOptions} onChange={(v) => setAccountType(v as AccountType)} />
        <Field label="Bank or provider" value={institution} onChangeText={setInstitution} placeholder="Optional" />
        <MoneyField
          label="Opening balance"
          value={opening}
          onChangeText={setOpening}
          allowNegative
          hint="Can't change once the account has been reconciled."
        />
        <Button title="Save" onPress={save} loading={write.isPending} />
      </Stack>
    </Sheet>
  );
}
