import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import { api, newIdempotencyKey, type RequestOptions } from './api';
import type {
  Account,
  Allocation,
  AllocationTemplate,
  ImportBatch,
  ImportBatchSummary,
  Reconciliation,
  ReconciliationSummary,
  RecurringRule,
  AppNotification,
  BreakdownReport,
  Budget,
  CashFlowReport,
  Category,
  CategoryKind,
  Contribution,
  Dashboard,
  ExpectedList,
  Goal,
  IncomeExpenseReport,
  IncomeSource,
  Me,
  NetWorthReport,
  ObligationDetail,
  Obligation,
  Occurrence,
  OnboardingState,
  Page,
  Session,
  Transaction,
  TransactionDetail,
  Workspace,
} from './types';

/** Every workspace query starts with ['ws', id], so one invalidation refreshes them all. */
export const wsKey = (workspaceId: string, ...rest: unknown[]): QueryKey => ['ws', workspaceId, ...rest];
const ws = (workspaceId: string, path: string) => `/workspaces/${workspaceId}${path}`;

// ---------- User ----------

export const useMe = (enabled = true) =>
  useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/me'), enabled });

export const useWorkspaces = () =>
  useQuery({ queryKey: ['workspaces'], queryFn: () => api<Workspace[]>('/workspaces') });

export const useOnboarding = () =>
  useQuery({ queryKey: ['onboarding'], queryFn: () => api<OnboardingState>('/onboarding') });

export const useSessions = () =>
  useQuery({ queryKey: ['sessions'], queryFn: () => api<Session[]>('/me/sessions') });

export const useNotifications = () =>
  useInfiniteQuery({
    queryKey: ['notifications'],
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) =>
      api<{ items: AppNotification[]; unreadCount: number; nextBefore: number | null }>('/notifications', {
        query: { limit: 30, before: pageParam },
      }),
    getNextPageParam: (last) => last.nextBefore ?? undefined,
  });

export const useUnreadCount = () =>
  useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () =>
      api<{ unreadCount: number }>('/notifications', { query: { unread: 'true', limit: 1 } }),
    select: (d) => d.unreadCount,
    refetchInterval: 60_000,
  });

// ---------- Workspace data ----------

export const useDashboard = (workspaceId: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'dashboard'),
    queryFn: () => api<Dashboard>(ws(workspaceId, '/dashboard')),
    enabled: !!workspaceId,
  });

export const useAccounts = (workspaceId: string, status: 'active' | 'archived' | 'all' = 'active') =>
  useQuery({
    queryKey: wsKey(workspaceId, 'accounts', status),
    queryFn: () =>
      api<{ accounts: Account[]; totalKobo: string }>(ws(workspaceId, '/accounts'), { query: { status } }),
    enabled: !!workspaceId,
  });

export const useAccount = (workspaceId: string, id: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'account', id),
    queryFn: () => api<Account>(ws(workspaceId, `/accounts/${id}`)),
    enabled: !!workspaceId && !!id,
  });

export const useCategories = (workspaceId: string, kind?: CategoryKind, includeArchived = false) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'categories', kind ?? 'all', includeArchived),
    queryFn: () =>
      api<Category[]>(ws(workspaceId, '/categories'), {
        query: { kind, includeArchived: includeArchived ? 'true' : undefined },
      }),
    enabled: !!workspaceId,
  });

export type TransactionFilters = {
  kind?: string;
  status?: string;
  search?: string;
  accountId?: string;
  categoryId?: string;
  from?: string;
  to?: string;
};

export const useTransactions = (workspaceId: string, filters: TransactionFilters = {}) =>
  useInfiniteQuery({
    queryKey: wsKey(workspaceId, 'transactions', filters),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      api<Page<Transaction>>(ws(workspaceId, '/transactions'), {
        query: { ...filters, limit: 30, cursor: pageParam },
      }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: !!workspaceId,
  });

export const useTransaction = (workspaceId: string, id: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'transaction', id),
    queryFn: () => api<TransactionDetail>(ws(workspaceId, `/transactions/${id}`)),
    enabled: !!workspaceId && !!id,
  });

export const useBudgets = (workspaceId: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'budgets'),
    queryFn: () => api<Budget[]>(ws(workspaceId, '/budgets')),
    enabled: !!workspaceId,
  });

export const useBudget = (workspaceId: string, id: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'budget', id),
    queryFn: () => api<Budget>(ws(workspaceId, `/budgets/${id}`)),
    enabled: !!workspaceId && !!id,
  });

export const useGoals = (workspaceId: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'goals'),
    queryFn: () => api<Goal[]>(ws(workspaceId, '/savings/goals')),
    enabled: !!workspaceId,
  });

export const useGoal = (workspaceId: string, id: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'goal', id),
    queryFn: () => api<Goal>(ws(workspaceId, `/savings/goals/${id}`)),
    enabled: !!workspaceId && !!id,
  });

export const useContributions = (workspaceId: string, id: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'goal', id, 'contributions'),
    queryFn: () => api<Contribution[]>(ws(workspaceId, `/savings/goals/${id}/contributions`)),
    enabled: !!workspaceId && !!id,
  });

export const useObligations = (workspaceId: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'obligations'),
    queryFn: () => api<Obligation[]>(ws(workspaceId, '/obligations')),
    enabled: !!workspaceId,
  });

export const useObligation = (workspaceId: string, id: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'obligation', id),
    queryFn: () => api<ObligationDetail>(ws(workspaceId, `/obligations/${id}`)),
    enabled: !!workspaceId && !!id,
  });

export const useOccurrences = (workspaceId: string, query: { from?: string; to?: string; status?: string }) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'occurrences', query),
    queryFn: () => api<Occurrence[]>(ws(workspaceId, '/obligation-occurrences'), { query }),
    enabled: !!workspaceId,
  });

export const useExpectedPayments = (workspaceId: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'expected'),
    queryFn: () => api<ExpectedList>(ws(workspaceId, '/expected-payments')),
    enabled: !!workspaceId,
  });

export const useIncomeSources = (workspaceId: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'income-sources'),
    queryFn: () => api<IncomeSource[]>(ws(workspaceId, '/income-sources')),
    enabled: !!workspaceId,
  });

export const useIncomeExpense = (workspaceId: string, from: string, to: string, groupBy = 'month') =>
  useQuery({
    queryKey: wsKey(workspaceId, 'report', 'income-expense', from, to, groupBy),
    queryFn: () =>
      api<IncomeExpenseReport>(ws(workspaceId, '/reports/income-expense'), { query: { from, to, groupBy } }),
    enabled: !!workspaceId,
  });

export const useBreakdown = (workspaceId: string, from: string, to: string, kind: CategoryKind) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'report', 'breakdown', from, to, kind),
    queryFn: () => api<BreakdownReport>(ws(workspaceId, '/reports/expenses'), { query: { from, to, kind } }),
    enabled: !!workspaceId,
  });

export const useCashFlow = (workspaceId: string, from: string, to: string, groupBy = 'month') =>
  useQuery({
    queryKey: wsKey(workspaceId, 'report', 'cash-flow', from, to, groupBy),
    queryFn: () => api<CashFlowReport>(ws(workspaceId, '/reports/cash-flow'), { query: { from, to, groupBy } }),
    enabled: !!workspaceId,
  });

export const useNetWorth = (workspaceId: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'report', 'net-worth'),
    queryFn: () => api<NetWorthReport>(ws(workspaceId, '/reports/net-worth')),
    enabled: !!workspaceId,
  });

export const useImports = (workspaceId: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'imports'),
    queryFn: () => api<ImportBatchSummary[]>(ws(workspaceId, '/imports')),
    enabled: !!workspaceId,
  });

export const useImport = (workspaceId: string, id: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'import', id),
    queryFn: () => api<ImportBatch>(ws(workspaceId, `/imports/${id}`)),
    enabled: !!workspaceId && !!id,
  });

export const useReconciliations = (workspaceId: string, accountId: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'reconciliations', accountId),
    queryFn: () => api<ReconciliationSummary[]>(ws(workspaceId, `/accounts/${accountId}/reconciliations`)),
    enabled: !!workspaceId && !!accountId,
  });

export const useReconciliation = (workspaceId: string, id: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'reconciliation', id),
    queryFn: () => api<Reconciliation>(ws(workspaceId, `/reconciliations/${id}`)),
    enabled: !!workspaceId && !!id,
  });

export const useRecurringRules = (workspaceId: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'recurring'),
    queryFn: () => api<RecurringRule[]>(ws(workspaceId, '/recurring-rules')),
    enabled: !!workspaceId,
  });

export const useAllocationTemplates = (workspaceId: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'allocation-templates'),
    queryFn: () => api<AllocationTemplate[]>(ws(workspaceId, '/allocations/templates')),
    enabled: !!workspaceId,
  });

export const useAllocations = (workspaceId: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'allocations'),
    queryFn: () => api<Allocation[]>(ws(workspaceId, '/allocations')),
    enabled: !!workspaceId,
  });

export const useAllocation = (workspaceId: string, id: string) =>
  useQuery({
    queryKey: wsKey(workspaceId, 'allocation', id),
    queryFn: () => api<Allocation>(ws(workspaceId, `/allocations/${id}`)),
    enabled: !!workspaceId && !!id,
  });

// ---------- Writes ----------

/**
 * One key per user action: kept across retries of the same submit, replaced after success,
 * so a flaky network never records the same payment twice.
 */
export function useIdempotencyKey() {
  const key = useRef(newIdempotencyKey());
  const reset = useCallback(() => {
    key.current = newIdempotencyKey();
  }, []);
  return { get: () => key.current, reset };
}

type WriteArgs = { path: string } & RequestOptions;

/** A write that refreshes everything in the workspace (and the user-level lists) afterwards. */
export function useWrite<T = unknown>() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ path, ...options }: WriteArgs) => api<T>(path, { method: 'POST', ...options }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ws'] });
      void queryClient.invalidateQueries({ queryKey: ['me'] });
      void queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      void queryClient.invalidateQueries({ queryKey: ['onboarding'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export const wsPath = ws;
