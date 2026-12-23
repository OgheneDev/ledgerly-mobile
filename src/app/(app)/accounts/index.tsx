import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { accountTypeLabel, AccountIcon } from '../../../components/labels';
import { ListCardSkeleton, SummarySkeleton } from '../../../components/skeletons';
import { Badge, Button, Card, Divider, Empty, ErrorState, ListItem, Money, Screen, Segmented, Stack, Txt } from '../../../components/ui';
import { useAccounts } from '../../../lib/queries';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function Accounts() {
  const router = useRouter();
  const { workspace, canEdit } = useWorkspace();
  const [filter, setFilter] = useState<'active' | 'archived'>('active');
  const accounts = useAccounts(workspace?.id ?? '', filter);

  if (accounts.isError) return <ErrorState error={accounts.error} onRetry={() => accounts.refetch()} />;
  const list = accounts.data?.accounts;

  return (
    <Screen
      onRefresh={() => accounts.refetch()}
      footer={canEdit ? <Button title="Add account" onPress={() => router.push('/accounts/new')} /> : undefined}
    >
      <Stack gap={space.lg}>
        {accounts.data ? (
          <Card>
            <Txt variant="overline" muted>
              Total in {workspace?.name}
            </Txt>
            <Money value={accounts.data.totalKobo} variant="display" tone="auto" style={{ marginTop: 4 }} />
            <Txt variant="caption" faint>
              Active accounts only
            </Txt>
          </Card>
        ) : (
          <SummarySkeleton />
        )}
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'active', label: 'Active' },
            { value: 'archived', label: 'Archived' },
          ]}
        />
        {list ? (
          <Card padded={false}>
            {list.length ? (
              list.map((a, i) => (
                <View key={a.id}>
                  {i > 0 ? <Divider inset={66} /> : null}
                  <ListItem
                    icon={<AccountIcon type={a.accountType} />}
                    title={a.name}
                    subtitle={[accountTypeLabel[a.accountType], a.institution].filter(Boolean).join(' · ')}
                    onPress={() => router.push({ pathname: '/accounts/[id]', params: { id: a.id } })}
                    right={
                      <View style={{ alignItems: 'flex-end', gap: 3 }}>
                        <Money value={a.balanceKobo} tone="auto" />
                        {a.lastReconciledAt ? <Badge label="Reconciled" tone="success" /> : null}
                      </View>
                    }
                  />
                </View>
              ))
            ) : (
              <Empty illustration="wallet"
                title={filter === 'active' ? 'No accounts yet' : 'No archived accounts'}
                body={filter === 'active' ? 'Add bank accounts, wallets and cash to track your balance.' : undefined}
              />
            )}
          </Card>
        ) : (
          <ListCardSkeleton />
        )}
      </Stack>
    </Screen>
  );
}
