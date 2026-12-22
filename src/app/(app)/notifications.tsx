import { useRouter } from 'expo-router';
import { Bell, CalendarClock, HandCoins, PiggyBank, Repeat, Target } from 'lucide-react-native';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { Button, Divider, Empty, ErrorState, IconBadge, Txt } from '../../components/ui';
import { api } from '../../lib/api';
import { formatTimestamp } from '../../lib/dates';
import { useNotifications, useWrite } from '../../lib/queries';
import type { AppNotification } from '../../lib/types';
import { space, useColors } from '../../lib/theme';
import { useWorkspace } from '../../lib/workspace';

export default function Notifications() {
  const c = useColors();
  const router = useRouter();
  const { workspaces, select } = useWorkspace();
  const query = useNotifications();
  const write = useWrite();
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const unread = query.data?.pages[0]?.unreadCount ?? 0;

  async function open(n: AppNotification) {
    if (!n.readAt) {
      void api(`/notifications/${n.id}/read`, { method: 'POST' })
        .then(() => query.refetch())
        .catch(() => undefined);
    }
    if (!n.entityId) return;
    if (n.workspaceId && workspaces.some((w) => w.id === n.workspaceId)) select(n.workspaceId);
    const id = n.entityId;
    if (n.type === 'budget_alert') router.push({ pathname: '/budgets/[id]', params: { id } });
    else if (n.type === 'goal_completed') router.push({ pathname: '/goals/[id]', params: { id } });
    else if (n.type === 'payment_reminder') router.push({ pathname: '/income/[id]', params: { id } });
    else if (n.type === 'bill_reminder') router.push({ pathname: '/plan', params: { tab: 'bills' } });
  }

  const icon = (type: string) => {
    const size = 18;
    switch (type) {
      case 'budget_alert':
        return <Target size={size} color={c.warning} />;
      case 'bill_reminder':
        return <CalendarClock size={size} color={c.primary} />;
      case 'payment_reminder':
        return <HandCoins size={size} color={c.primary} />;
      case 'goal_completed':
        return <PiggyBank size={size} color={c.income} />;
      case 'recurring_failed':
        return <Repeat size={size} color={c.expense} />;
      default:
        return <Bell size={size} color={c.primary} />;
    }
  };

  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;

  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentInsetAdjustmentBehavior="automatic"
      data={items}
      keyExtractor={(n) => n.id}
      ListHeaderComponent={
        unread ? (
          <View style={{ padding: space.lg, paddingBottom: space.sm }}>
            <Button title={`Mark all ${unread} as read`} variant="secondary" size="sm" loading={write.isPending} onPress={() => write.mutate({ path: '/notifications/read-all' })} />
          </View>
        ) : undefined
      }
      ItemSeparatorComponent={() => <Divider inset={66} />}
      renderItem={({ item: n }) => (
        <Pressable
          onPress={() => open(n)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            gap: space.md,
            padding: space.lg,
            backgroundColor: pressed ? c.surfaceMuted : n.readAt ? 'transparent' : c.surface,
          })}
        >
          <IconBadge>{icon(n.type)}</IconBadge>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="label" weight={n.readAt ? 'medium' : 'semibold'}>
              {n.title}
            </Txt>
            <Txt variant="caption" muted>
              {n.body}
            </Txt>
            <Txt variant="caption" faint>
              {formatTimestamp(n.createdAt)}
            </Txt>
          </View>
          {!n.readAt ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.primary, marginTop: 6 }} /> : null}
        </Pressable>
      )}
      ListEmptyComponent={
        query.isPending ? (
          <ActivityIndicator color={c.primary} style={{ margin: space.xl }} />
        ) : (
          <Empty title="You're all caught up" body="Budget alerts, bill reminders and goal milestones will show here." icon={<Bell size={28} color={c.primary} />} />
        )
      }
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
      }}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={c.primary} />}
    />
  );
}
