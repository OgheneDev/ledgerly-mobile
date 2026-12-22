/** Shapes returned by the Ledgerly API. Kobo amounts arrive as decimal strings. */
export type KoboString = string;
export type Day = string;

export type Theme = 'light' | 'dark' | 'system';

export type NotificationSettings = {
  budgetAlerts: boolean;
  billReminders: boolean;
  paymentReminders: boolean;
  goalAlerts: boolean;
};

export type OnboardingState = Partial<
  Record<'businessWorkspace' | 'accounts' | 'categories', 'done' | 'skipped'>
>;

export type Me = {
  id: string;
  email: string;
  fullName: string;
  status: string;
  emailVerifiedAt: string | null;
  createdAt: string;
  preferences: {
    theme: Theme;
    defaultWorkspaceId: string | null;
    notificationSettings: Partial<NotificationSettings> | null;
    onboardingState: OnboardingState | null;
  } | null;
  workspaces: { id: string; name: string; type: WorkspaceType; currency: string; role: Role }[];
};

export type WorkspaceType = 'personal' | 'business';
export type Role = 'owner' | 'viewer';

export type Workspace = {
  id: string;
  name: string;
  type: WorkspaceType;
  timezone: string;
  currency: string;
  status: 'active' | 'archived';
  role: Role;
};

export type Session = {
  id: string;
  ip: string | null;
  userAgent: string | null;
  deviceName: string | null;
  lastSeenAt: string;
  current?: boolean;
};

export type AccountType = 'bank' | 'mobile_wallet' | 'cash' | 'credit' | 'other';

export type Account = {
  id: string;
  name: string;
  accountType: AccountType;
  institution: string | null;
  currency: string;
  status: 'active' | 'archived';
  archivedAt: string | null;
  openingBalanceKobo: KoboString;
  openingBalanceDate: Day;
  lastReconciledAt: string | null;
  balanceKobo: KoboString;
};

export type CategoryKind = 'income' | 'expense';
export type Category = {
  id: string;
  name: string;
  kind: CategoryKind;
  isSystem: boolean;
  archivedAt: string | null;
};

export type TransactionKind =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'workspace_in'
  | 'workspace_out'
  | 'adjustment_in'
  | 'adjustment_out';
export type TransactionStatus = 'pending' | 'posted' | 'voided';

export type Transaction = {
  id: string;
  workspaceId: string;
  kind: TransactionKind;
  status: TransactionStatus;
  accountId: string;
  counterAccountId: string | null;
  /** Set on transfers between workspaces: OWNER_CONTRIBUTION, OWNER_WITHDRAWAL or WORKSPACE_TRANSFER. */
  systemCode: string | null;
  transferGroupId: string | null;
  amountKobo: KoboString;
  currency: string;
  occurredOn: Day;
  description: string;
  notes: string | null;
  incomeSourceId: string | null;
  expectedPaymentId: string | null;
  revision: number;
  createdAt: string;
  postedAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  splits: { categoryId: string; categoryName: string; amountKobo: KoboString }[];
};

export type TransactionDetail = Transaction & {
  reconciledAccountIds: string[];
  history: { action: string; data: unknown; userId: string | null; createdAt: string }[];
};

export type Page<T> = { items: T[]; nextCursor: string | null };

export type Usage = {
  limitKobo: KoboString;
  carriedKobo: KoboString;
  availableKobo: KoboString;
  spentKobo: KoboString;
  remainingKobo: KoboString;
  percentUsed: number;
};

export type BudgetPeriod = 'weekly' | 'monthly' | 'custom';
export type Budget = {
  id: string;
  name: string;
  period: BudgetPeriod;
  startsOn: Day;
  endsOn: Day | null;
  totalLimitKobo: KoboString;
  rollover: boolean;
  alertPercent: number;
  archivedAt: string | null;
  categories: { categoryId: string; name: string; limitKobo: KoboString }[];
  performance: {
    period: { from: Day; to: Day };
    daysLeft: number;
    total: Usage;
    categories: (Usage & { categoryId: string; name: string })[];
  } | null;
};

export type GoalStatus = 'active' | 'paused' | 'completed' | 'archived';
export type Goal = {
  id: string;
  name: string;
  status: GoalStatus;
  accountId: string | null;
  targetKobo: KoboString;
  targetDate: Day | null;
  savedKobo: KoboString;
  remainingKobo: KoboString;
  percentSaved: number;
  monthlyNeededKobo: KoboString | null;
  completedAt: string | null;
  createdAt: string;
};

export type Contribution = {
  id: string;
  type: 'contribution' | 'withdrawal';
  amountKobo: KoboString;
  occurredOn: Day;
  note: string | null;
  transactionId: string | null;
  voided: boolean;
  createdAt: string;
};

export type ObligationKind = 'bill' | 'subscription' | 'debt';
export type Frequency = 'once' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type OccurrenceStatus = 'due' | 'overdue' | 'paid' | 'cancelled';

export type Occurrence = {
  id: string;
  obligationId: string;
  name: string;
  kind: ObligationKind;
  reminderDays: number;
  dueOn: Day;
  amountKobo: KoboString;
  paidKobo: KoboString;
  status: OccurrenceStatus;
};

export type Obligation = {
  id: string;
  kind: ObligationKind;
  name: string;
  payee: string | null;
  amountKobo: KoboString;
  principalKobo: KoboString | null;
  frequency: Frequency;
  firstDueOn: Day;
  endsOn: Day | null;
  categoryId: string | null;
  reminderDays: number;
  cancelledAt: string | null;
  paidKobo: KoboString;
  outstandingKobo: KoboString | null;
  overdueCount: number;
  nextDue: { occurrenceId: string; dueOn: Day; amountKobo: KoboString; status: OccurrenceStatus } | null;
};

export type ObligationDetail = Obligation & { occurrences: Occurrence[] };

export type PaymentStatus = 'expected' | 'partially_received' | 'overdue' | 'received' | 'cancelled';
export type ExpectedPayment = {
  id: string;
  description: string;
  incomeSourceId: string | null;
  sourceName: string | null;
  amountKobo: KoboString;
  dueOn: Day;
  receivedKobo: KoboString;
  outstandingKobo: KoboString;
  status: PaymentStatus;
};
export type ExpectedList = {
  items: ExpectedPayment[];
  outstandingKobo: KoboString;
  outstandingBySource: { incomeSourceId: string | null; sourceName: string | null; outstandingKobo: KoboString }[];
};

export type IncomeSource = { id: string; name: string; archivedAt: string | null };

export type CashFlowPeriod = {
  period: Day;
  incomeKobo: KoboString;
  expenseKobo: KoboString;
  netKobo: KoboString;
  closingBalanceKobo: KoboString;
};

export type Dashboard = {
  date: Day;
  totalBalanceKobo: KoboString;
  accounts: { id: string; name: string; accountType: AccountType; balanceKobo: KoboString }[];
  month: { from: Day; incomeKobo: KoboString; expenseKobo: KoboString; netKobo: KoboString };
  cashFlow: CashFlowPeriod[];
  budgets: Budget[];
  upcomingObligations: Occurrence[];
  recentTransactions: Transaction[];
  savingsGoals: Goal[];
  outstandingPaymentsKobo: KoboString;
};

export type IncomeExpenseReport = {
  from: Day;
  to: Day;
  incomeKobo: KoboString;
  expenseKobo: KoboString;
  netKobo: KoboString;
  periods: { period: Day; incomeKobo: KoboString; expenseKobo: KoboString; netKobo: KoboString }[];
};

export type BreakdownReport = {
  totalKobo: KoboString;
  categories: { categoryId: string; name: string; amountKobo: KoboString; transactions: number; percent: number }[];
};

export type NetWorthReport = {
  date: Day;
  assetsKobo: KoboString;
  overdrawnKobo: KoboString;
  debtsKobo: KoboString;
  netWorthKobo: KoboString;
};

export type CashFlowReport = {
  openingBalanceKobo: KoboString;
  closingBalanceKobo: KoboString;
  periods: CashFlowPeriod[];
};

export type AppNotification = {
  id: string;
  seq: number;
  workspaceId: string | null;
  type: 'budget_alert' | 'bill_reminder' | 'payment_reminder' | 'goal_completed' | 'recurring_failed' | string;
  title: string;
  body: string;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
};

// ---------- CSV imports ----------

export type DateFormat = 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'DD-MMM-YYYY';

export type CsvMapping = {
  date: string;
  description: string;
  amount?: string;
  debit?: string;
  credit?: string;
  dateFormat: DateFormat;
  skipRows: number;
};

export type CsvPreview = {
  headers: string[];
  rowCount: number;
  sample: Record<string, string>[];
  suggestedMapping: Partial<Pick<CsvMapping, 'date' | 'description' | 'amount' | 'debit' | 'credit'>>;
};

export type ImportStatus = 'review' | 'confirmed' | 'cancelled';
export type ImportBatchSummary = {
  id: string;
  accountId: string;
  fileName: string;
  status: ImportStatus;
  createdAt: string;
  confirmedAt: string | null;
};

export type ImportRow = {
  id: string;
  rowNumber: number;
  raw: Record<string, string>;
  status: 'valid' | 'duplicate' | 'invalid';
  errors: string[];
  included: boolean;
  kind: CategoryKind | null;
  occurredOn: Day | null;
  description: string | null;
  amountKobo: KoboString | null;
  categoryId: string | null;
  duplicateOfId: string | null;
  transactionId: string | null;
};

export type ImportBatch = ImportBatchSummary & {
  mapping: CsvMapping;
  summary: { rows: number; valid: number; duplicates: number; invalid: number; included: number };
  rows: ImportRow[];
};

// ---------- Reconciliation ----------

export type ReconciliationStatus = 'open' | 'completed' | 'cancelled';
export type ReconciliationSummary = {
  id: string;
  accountId: string;
  statementDate: Day;
  statementBalanceKobo: KoboString;
  status: ReconciliationStatus;
  createdAt: string;
  completedAt: string | null;
};
export type Reconciliation = {
  id: string;
  accountId: string;
  statementDate: Day;
  statementBalanceKobo: KoboString;
  status: ReconciliationStatus;
  completedAt: string | null;
  clearedBalanceKobo: KoboString;
  differenceKobo: KoboString;
  transactions: {
    id: string;
    occurredOn: Day;
    description: string;
    kind: TransactionKind;
    effectKobo: KoboString;
    cleared: boolean;
  }[];
};

// ---------- Recurring rules ----------

export type RecurringFrequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type RecurringRule = {
  id: string;
  kind: 'income' | 'expense' | 'transfer';
  accountId: string;
  counterAccountId: string | null;
  categoryId: string | null;
  amountKobo: KoboString;
  description: string;
  frequency: RecurringFrequency;
  startOn: Day;
  endsOn: Day | null;
  runs: number;
  nextRunOn: Day;
  autoPost: boolean;
  status: 'active' | 'paused' | 'ended';
  lastError: string | null;
  createdAt: string;
};

// ---------- Income allocation ----------

export type AllocationTarget = { budgetId?: string | null; goalId?: string | null; accountId?: string | null };

export type TemplateItem = AllocationTarget & {
  id?: string;
  name: string;
  method: 'percent' | 'fixed';
  /** Hundredths of a percent: 2550 is 25.5%. */
  basisPoints?: number | null;
  amountKobo?: KoboString | number | null;
};

export type AllocationTemplate = { id: string; name: string; items: TemplateItem[] };

export type Allocation = {
  id: string;
  transactionId: string;
  templateId: string | null;
  description: string;
  occurredOn: Day;
  incomeStatus: TransactionStatus;
  incomeKobo: KoboString;
  allocatedKobo: KoboString;
  unallocatedKobo: KoboString;
  items: (AllocationTarget & {
    id: string;
    name: string;
    amountKobo: KoboString;
    transferred: boolean;
    transferTransactionId: string | null;
  })[];
};
