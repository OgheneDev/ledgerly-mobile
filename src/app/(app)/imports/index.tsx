import { useRouter } from 'expo-router';
import { FileSpreadsheet } from 'lucide-react-native';
import { View } from 'react-native';
import { ListCardSkeleton } from '../../../components/skeletons';
import { Badge, Button, Card, Divider, Empty, ErrorState, IconBadge, ListItem, Screen, Stack, Txt } from '../../../components/ui';
import { formatTimestamp } from '../../../lib/dates';
import { useAccounts, useImports } from '../../../lib/queries';
import { space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

const STATUS = {
  review: { label: 'To review', tone: 'warning' },
  confirmed: { label: 'Imported', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
} as const;

export default function Imports() {
  const c = useColors();
  const router = useRouter();
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const imports = useImports(workspaceId);
  const accounts = useAccounts(workspaceId, 'all');

  if (imports.isError) return <ErrorState error={imports.error} onRetry={() => imports.refetch()} />;
  const name = (id: string) => accounts.data?.accounts.find((a) => a.id === id)?.name ?? 'Account';

  return (
    <Screen
      onRefresh={() => imports.refetch()}
      footer={canEdit ? <Button title="Import a CSV file" onPress={() => router.push('/imports/new')} /> : undefined}
    >
      <Stack gap={space.lg}>
        <Txt muted>
          Bring in a bank statement exported as CSV. You review every row first: likely duplicates are left out, and nothing is recorded
          until you confirm.
        </Txt>
        {imports.data ? (
          <Card padded={false}>
            {imports.data.length ? (
              imports.data.map((b, i) => (
                <View key={b.id}>
                  {i > 0 ? <Divider inset={66} /> : null}
                  <ListItem
                    icon={
                      <IconBadge>
                        <FileSpreadsheet size={18} color={c.primary} />
                      </IconBadge>
                    }
                    title={b.fileName}
                    subtitle={`${name(b.accountId)} · ${formatTimestamp(b.createdAt)}`}
                    onPress={() => router.push({ pathname: '/imports/[id]', params: { id: b.id } })}
                    right={<Badge label={STATUS[b.status].label} tone={STATUS[b.status].tone} />}
                    chevron
                  />
                </View>
              ))
            ) : (
              <Empty illustration="sheet" title="No imports yet" />
            )}
          </Card>
        ) : (
          <ListCardSkeleton />
        )}
      </Stack>
    </Screen>
  );
}
