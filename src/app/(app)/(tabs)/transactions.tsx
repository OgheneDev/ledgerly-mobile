import { useRouter } from 'expo-router';
import { Search, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fab } from '../../../components/fab';
import { TransactionRow } from '../../../components/transaction-row';
import { ListCardSkeleton } from '../../../components/skeletons';
import { WorkspaceHeader } from '../../../components/workspace-header';
import { Chip, Divider, Empty, ErrorState, Field, Row, SkeletonList, Txt, usePullRefresh } from '../../../components/ui';
import { useAccounts, useTransactions, type TransactionFilters } from '../../../lib/queries';
import { radius, space, useColors } from '../../../lib/theme';
import { useWorkspace, useWorkspaceId } from '../../../lib/workspace';

const KINDS = [
  { value: '', label: 'All' },
  { value: 'expense', label: 'Expenses' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfers' },
];
const STATUSES = [
  { value: '', label: 'Any status' },
  { value: 'pending', label: 'Pending' },
  { value: 'voided', label: 'Voided' },
];

export default function Transactions() {
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const workspaceId = useWorkspaceId();
  const { canEdit } = useWorkspace();
  const accounts = useAccounts(workspaceId, 'all');

  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('');
  const [accountId, setAccountId] = useState('');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');

  // Wait for a pause in typing before searching.
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchText.trim()), 350);
    return () => clearTimeout(t);
  }, [searchText]);

  const filters: TransactionFilters = useMemo(
    () => ({ kind: kind || undefined, status: status || undefined, accountId: accountId || undefined, search: search || undefined }),
    [kind, status, accountId, search],
  );
  const query = useTransactions(workspaceId, filters);
  const pull = usePullRefresh(query.refetch);
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const accountName = (id: string) => accounts.data?.accounts.find((a) => a.id === id)?.name;
  const filtered = !!(kind || status || accountId || search);

  const header = (
    <View style={{ paddingHorizontal: space.lg, paddingTop: insets.top + space.sm }}>
      <WorkspaceHeader title="Activity" />
      <Field
        value={searchText}
        onChangeText={setSearchText}
        placeholder="Search descriptions and notes"
        autoCorrect={false}
        returnKeyType="search"
        right={
          searchText ? (
            <Pressable onPress={() => setSearchText('')} hitSlop={8} accessibilityLabel="Clear search">
              <X size={18} color={c.textMuted} />
            </Pressable>
          ) : (
            <Search size={18} color={c.textFaint} />
          )
        }
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space.md, marginHorizontal: -space.lg }}>
        <Row style={{ paddingHorizontal: space.lg }}>
          {KINDS.map((k) => (
            <Chip key={k.value} label={k.label} selected={kind === k.value} onPress={() => setKind(k.value)} />
          ))}
          <View style={{ width: 1, height: 20, backgroundColor: c.border, marginHorizontal: 4 }} />
          {STATUSES.map((s) => (
            <Chip key={s.value} label={s.label} selected={status === s.value} onPress={() => setStatus(s.value)} />
          ))}
        </Row>
      </ScrollView>
      {accounts.data && accounts.data.accounts.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space.sm, marginHorizontal: -space.lg }}>
          <Row style={{ paddingHorizontal: space.lg }}>
            <Chip label="All accounts" selected={!accountId} onPress={() => setAccountId('')} />
            {accounts.data.accounts.map((a) => (
              <Chip key={a.id} label={a.name} selected={accountId === a.id} onPress={() => setAccountId(a.id)} />
            ))}
          </Row>
        </ScrollView>
      ) : null}
      <View style={{ height: space.md }} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <FlatList
        data={items}
        keyExtractor={(t) => t.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: 96 }}
        renderItem={({ item, index }) => (
          <View
            style={{
              marginHorizontal: space.lg,
              backgroundColor: c.surface,
              borderColor: c.border,
              borderLeftWidth: 0.5,
              borderRightWidth: 0.5,
              borderTopWidth: index === 0 ? 0.5 : 0,
              borderBottomWidth: index === items.length - 1 ? 0.5 : 0,
              borderTopLeftRadius: index === 0 ? radius.lg : 0,
              borderTopRightRadius: index === 0 ? radius.lg : 0,
              borderBottomLeftRadius: index === items.length - 1 ? radius.lg : 0,
              borderBottomRightRadius: index === items.length - 1 ? radius.lg : 0,
              overflow: 'hidden',
            }}
          >
            {index > 0 ? <Divider inset={66} /> : null}
            <TransactionRow t={item} accountName={accountName} />
          </View>
        )}
        ListEmptyComponent={
          query.isPending ? (
            <View style={{ marginHorizontal: space.lg }}>
              <ListCardSkeleton rows={8} />
            </View>
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => query.refetch()} />
          ) : (
            <Empty illustration={filtered ? 'search' : 'receipt'}
              title={filtered ? 'No matches' : 'No transactions yet'}
              body={filtered ? 'Try a different search or filter.' : 'Income, expenses and transfers you record will show here.'}
              action={!filtered && canEdit ? 'Add transaction' : undefined}
              onAction={() => router.push('/transaction/new')}
            />
          )
        }
        ListFooterComponent={
          query.isFetchingNextPage ? (
            <View style={{ marginHorizontal: space.lg }}>
              <SkeletonList rows={2} />
            </View>
          ) : query.hasNextPage ? undefined : items.length > 20 ? (
            <Txt variant="caption" faint align="center" style={{ margin: space.lg }}>
              That’s everything.
            </Txt>
          ) : undefined
        }
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
        }}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl {...pull} tintColor={c.primary} colors={[c.primary]} />
        }
      />
      {canEdit ? <Fab onPress={() => router.push('/transaction/new')} /> : null}
    </View>
  );
}
