import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  CreditCard,
  Landmark,
  Smartphone,
  Wallet,
} from 'lucide-react-native';
import type { AccountType, Frequency, ObligationKind, OccurrenceStatus, PaymentStatus, Transaction } from '../lib/types';
import { useColors } from '../lib/theme';
import { IconBadge } from './ui';

export const accountTypeLabel: Record<AccountType, string> = {
  bank: 'Bank account',
  mobile_wallet: 'Mobile wallet',
  cash: 'Cash',
  credit: 'Credit card',
  other: 'Other',
};

export const accountTypeOptions = (Object.keys(accountTypeLabel) as AccountType[]).map((value) => ({
  value,
  label: accountTypeLabel[value],
}));

export function AccountIcon({ type, size = 18 }: { type: AccountType; size?: number }) {
  const c = useColors();
  const Icon = { bank: Landmark, mobile_wallet: Smartphone, cash: Banknote, credit: CreditCard, other: Wallet }[type];
  return (
    <IconBadge tone="neutral">
      <Icon size={size} color={c.primary} />
    </IconBadge>
  );
}

/** Money coming in to the workspace, going out, or moving inside it. */
export function direction(t: Pick<Transaction, 'kind'>): 'in' | 'out' | 'move' {
  if (t.kind === 'income' || t.kind === 'workspace_in' || t.kind === 'adjustment_in') return 'in';
  if (t.kind === 'transfer') return 'move';
  return 'out';
}

export function TransactionIcon({ t }: { t: Pick<Transaction, 'kind'> }) {
  const c = useColors();
  const d = direction(t);
  if (d === 'in')
    return (
      <IconBadge tone="income">
        <ArrowDownLeft size={18} color={c.income} />
      </IconBadge>
    );
  if (d === 'move')
    return (
      <IconBadge tone="accent">
        <ArrowLeftRight size={18} color={c.text} />
      </IconBadge>
    );
  return (
    <IconBadge tone="expense">
      <ArrowUpRight size={18} color={c.expense} />
    </IconBadge>
  );
}

export const kindLabel: Record<Transaction['kind'], string> = {
  income: 'Income',
  expense: 'Expense',
  transfer: 'Transfer',
  workspace_in: 'From another workspace',
  workspace_out: 'To another workspace',
  adjustment_in: 'Adjustment in',
  adjustment_out: 'Adjustment out',
};

export const frequencyLabel: Record<Frequency, string> = {
  once: 'Once',
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};

export const obligationKindLabel: Record<ObligationKind, string> = {
  bill: 'Bill',
  subscription: 'Subscription',
  debt: 'Debt',
};

export const occurrenceTone = (s: OccurrenceStatus) =>
  (({ due: 'neutral', overdue: 'danger', paid: 'success', cancelled: 'neutral' }) as const)[s];

export const occurrenceLabel: Record<OccurrenceStatus, string> = {
  due: 'Due',
  overdue: 'Overdue',
  paid: 'Paid',
  cancelled: 'Skipped',
};

export const paymentLabel: Record<PaymentStatus, string> = {
  expected: 'Expected',
  partially_received: 'Part received',
  overdue: 'Overdue',
  received: 'Received',
  cancelled: 'Cancelled',
};

export const paymentTone = (s: PaymentStatus) =>
  (({ expected: 'neutral', partially_received: 'accent', overdue: 'danger', received: 'success', cancelled: 'neutral' }) as const)[s];

/** How a move between workspaces was classified by the API. */
export const systemCodeLabel: Record<string, string> = {
  OWNER_CONTRIBUTION: 'Owner contribution',
  OWNER_WITHDRAWAL: 'Owner withdrawal',
  WORKSPACE_TRANSFER: 'Transfer between workspaces',
  RECON_ADJUSTMENT: 'Reconciliation adjustment',
};
