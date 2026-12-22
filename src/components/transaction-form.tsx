import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ApiError } from '../lib/api';
import { isIsoDate, todayIn } from '../lib/dates';
import { parseNaira, toInput, maskNaira } from '../lib/money';
import {
  useAccounts,
  useCategories,
  useIdempotencyKey,
  useIncomeSources,
  useWrite,
  wsPath,
} from '../lib/queries';
import type { TransactionDetail } from '../lib/types';
import { space } from '../lib/theme';
import { useWorkspace } from '../lib/workspace';
import { checkSplit, SplitEditor, type SplitLine } from './split-editor';
import { Button, Card, DateField, ErrorBanner, Field, MoneyField, Screen, Segmented, SelectField, Stack, ToggleRow, Txt } from './ui';

type Kind = 'expense' | 'income' | 'transfer';

export function TransactionForm({ existing }: { existing?: TransactionDetail }) {
  const router = useRouter();
  const { workspace, workspaces } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const today = todayIn(workspace?.timezone);
  const write = useWrite();
  const idem = useIdempotencyKey();

  // A new transaction can open on a kind, e.g. from the Overview quick actions (?kind=income).
  const params = useLocalSearchParams<{ kind?: string }>();
  const requestedKind: Kind = params.kind === 'income' || params.kind === 'transfer' ? params.kind : 'expense';
  const initialKind: Kind = existing ? (existing.kind === 'income' ? 'income' : existing.kind === 'transfer' ? 'transfer' : 'expense') : requestedKind;
  const [kind, setKind] = useState<Kind>(initialKind);
  const [amount, setAmount] = useState(existing ? maskNaira(toInput(existing.amountKobo)) : '');
  const [accountId, setAccountId] = useState(existing?.accountId ?? '');
  const [toAccountId, setToAccountId] = useState(existing?.counterAccountId ?? '');
  const [categoryId, setCategoryId] = useState(existing?.splits.length === 1 ? existing.splits[0].categoryId : '');
  const initialLines = (existing?.splits ?? []).map((sp, i) => ({ key: i, categoryId: sp.categoryId, amount: maskNaira(toInput(sp.amountKobo)) }));
  const [split, setSplit] = useState((existing?.splits.length ?? 0) > 1);
  const [lines, setLines] = useState<SplitLine[]>(
    initialLines.length > 1
      ? initialLines
      : [
          { key: 1, categoryId: '', amount: '' },
          { key: 2, categoryId: '', amount: '' },
        ],
  );
  const [incomeSourceId, setIncomeSourceId] = useState(existing?.incomeSourceId ?? '');
  const [date, setDate] = useState(existing?.occurredOn ?? today);
  const [description, setDescription] = useState(existing?.description ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [pending, setPending] = useState(existing?.status === 'pending');
  const [postNow, setPostNow] = useState(false);
  const [touched, setTouched] = useState(false);

  const accounts = useAccounts(workspaceId);
  const categories = useCategories(workspaceId, kind === 'income' ? 'income' : 'expense');
  const sources = useIncomeSources(workspaceId);

  const accountOptions = useMemo(
    () => (accounts.data?.accounts ?? []).map((a) => ({ value: a.id, label: a.name })),
    [accounts.data],
  );
  const categoryOptions = useMemo(() => (categories.data ?? []).map((c) => ({ value: c.id, label: c.name })), [categories.data]);
  const sourceOptions = useMemo(
    () => (sources.data ?? []).filter((s) => !s.archivedAt).map((s) => ({ value: s.id, label: s.name })),
    [sources.data],
  );

  // Default to the first account so the common case is one tap shorter.
  useEffect(() => {
    if (!accountId && accountOptions.length && !existing) setAccountId(accountOptions[0].value);
  }, [accountId, accountOptions, existing]);

  const future = isIsoDate(date) && date > today;
  const amountKobo = parseNaira(amount);
  const errors = {
    amount: amountKobo === null ? 'Enter an amount greater than zero' : undefined,
    account: !accountId ? 'Choose an account' : undefined,
    toAccount:
      kind === 'transfer' && !toAccountId
        ? 'Choose where the money went'
        : kind === 'transfer' && toAccountId === accountId
          ? 'Choose a different account'
          : undefined,
    date: !isIsoDate(date) ? 'Use the format YYYY-MM-DD' : undefined,
    description: kind !== 'transfer' && !description.trim() ? 'Add a short description' : undefined,
  };
  const splitCheck = checkSplit(lines, amountKobo);
  const splitting = split && kind !== 'transfer';
  const valid = !Object.values(errors).some(Boolean) && (!splitting || !splitCheck.error);
  const fromApi = (f: string) => (write.error instanceof ApiError ? write.error.field(f) : undefined);
  const locked = existing && existing.reconciledAccountIds.length > 0;

  async function submit() {
    setTouched(true);
    if (!valid || amountKobo === null) return;
    const status = pending || future ? 'pending' : 'posted';
    try {
      if (existing) {
        const body: Record<string, unknown> = {};
        if (amountKobo !== Number(existing.amountKobo)) body.amountKobo = amountKobo;
        if (accountId !== existing.accountId) body.accountId = accountId;
        if (kind === 'transfer' && toAccountId !== existing.counterAccountId) body.toAccountId = toAccountId;
        if (date !== existing.occurredOn) body.occurredOn = date;
        if (description.trim() !== existing.description) body.description = description.trim();
        if ((notes.trim() || null) !== existing.notes) body.notes = notes.trim() || null;
        if (splitting) {
          const before = JSON.stringify(existing.splits.map((sp) => [sp.categoryId, String(sp.amountKobo)]));
          const after = JSON.stringify(splitCheck.body!.map((sp) => [sp.categoryId, String(sp.amountKobo)]));
          if (before !== after) body.splits = splitCheck.body;
        } else if (kind !== 'transfer' && categoryId && (existing.splits.length !== 1 || categoryId !== existing.splits[0].categoryId)) {
          body.categoryId = categoryId;
        }
        if (kind === 'income' && (incomeSourceId || null) !== existing.incomeSourceId) body.incomeSourceId = incomeSourceId || null;
        if (existing.status === 'pending' && postNow) body.status = 'posted';
        if (!Object.keys(body).length) return router.back();
        await write.mutateAsync({ path: wsPath(workspaceId, `/transactions/${existing.id}`), method: 'PATCH', body });
        router.back();
        return;
      }
      if (kind === 'transfer') {
        await write.mutateAsync({
          path: wsPath(workspaceId, '/transactions/transfers'),
          idempotencyKey: idem.get(),
          body: {
            status,
            fromAccountId: accountId,
            toAccountId,
            amountKobo,
            occurredOn: date,
            description: description.trim() || undefined,
            notes: notes.trim() || undefined,
          },
        });
      } else {
        await write.mutateAsync({
          path: wsPath(workspaceId, '/transactions'),
          idempotencyKey: idem.get(),
          body: {
            kind,
            status,
            accountId,
            amountKobo,
            occurredOn: date,
            description: description.trim(),
            notes: notes.trim() || undefined,
            categoryId: splitting ? undefined : categoryId || undefined,
            splits: splitting ? splitCheck.body : undefined,
            incomeSourceId: kind === 'income' && incomeSourceId ? incomeSourceId : undefined,
          },
        });
      }
      idem.reset();
      router.back();
    } catch {
      // Shown by ErrorBanner; the same idempotency key is reused on retry.
    }
  }

  return (
    <Screen footer={<Button title={existing ? 'Save changes' : 'Save'} onPress={submit} loading={write.isPending} />}>
      <Stack gap={space.lg}>
        {!existing ? (
          <Segmented<Kind>
            value={kind}
            onChange={(k) => {
              setKind(k);
              setCategoryId('');
              setLines((ls) => ls.map((l) => ({ ...l, categoryId: '' })));
            }}
            options={[
              { value: 'expense', label: 'Expense' },
              { value: 'income', label: 'Income' },
              { value: 'transfer', label: 'Transfer' },
            ]}
          />
        ) : null}
        {locked ? (
          <Card>
            <Txt variant="caption" muted>
              This transaction is part of a completed reconciliation, so it's locked. Reopen that reconciliation to correct it.
            </Txt>
          </Card>
        ) : null}
        <ErrorBanner error={write.error} />
        <MoneyField
          label="Amount"
          value={amount}
          onChangeText={setAmount}
          autoFocus={!existing}
          error={(touched && errors.amount) || fromApi('amountKobo')}
          style={{ fontSize: 22 }}
        />
        <SelectField
          label={kind === 'transfer' ? 'From account' : kind === 'income' ? 'Paid into' : 'Paid from'}
          value={accountId}
          options={accountOptions}
          onChange={setAccountId}
          placeholder={accountOptions.length ? 'Choose an account' : 'Add an account first'}
          error={touched ? errors.account : undefined}
        />
        {kind === 'transfer' ? (
          <SelectField
            label="To account"
            value={toAccountId}
            options={accountOptions.filter((a) => a.value !== accountId)}
            onChange={setToAccountId}
            error={touched ? errors.toAccount : undefined}
            hint="Moving money between your own accounts isn't income or spending."
          />
        ) : null}
        {kind === 'transfer' && !existing && workspaces.filter((w) => w.id !== workspaceId && w.role === 'owner').length ? (
          <Button
            title="Moving it to another workspace instead?"
            variant="ghost"
            size="sm"
            onPress={() => router.replace('/transaction/move-workspace')}
          />
        ) : null}
        {kind === 'transfer' ? null : (
          <>
            {splitting ? (
              <SplitEditor lines={lines} onChange={setLines} options={categoryOptions} totalKobo={amountKobo} showErrors={touched} />
            ) : (
              <SelectField
                label="Category"
                value={categoryId}
                options={categoryOptions}
                onChange={setCategoryId}
                placeholder="Uncategorized"
                allowClear
              />
            )}
            <ToggleRow
              label="Split across categories"
              detail="For one payment that covers several things, like a supermarket trip."
              value={split}
              onChange={(on) => {
                setSplit(on);
                if (on && categoryId && !lines.some((l) => l.categoryId)) {
                  setLines((ls) => ls.map((l, i) => (i === 0 ? { ...l, categoryId } : l)));
                }
              }}
            />
          </>
        )}
        {kind === 'income' && sourceOptions.length ? (
          <SelectField label="Income source" value={incomeSourceId} options={sourceOptions} onChange={setIncomeSourceId} placeholder="Optional" allowClear />
        ) : null}
        <Field
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder={kind === 'transfer' ? 'Transfer' : kind === 'income' ? 'e.g. Invoice #104 — Acme' : 'e.g. Groceries at Shoprite'}
          maxLength={200}
          error={(touched && errors.description) || fromApi('description')}
        />
        <DateField
          label="Date"
          value={date}
          onChange={setDate}
          today={today}
          error={(touched && errors.date) || fromApi('occurredOn')}
          hint={future ? 'Future-dated, so it stays pending until you post it.' : undefined}
        />
        {!existing ? (
          <ToggleRow
            label="Pending"
            detail="Recorded but not yet cleared. It won't change balances or budgets until posted."
            value={pending || future}
            onChange={setPending}
            disabled={future}
          />
        ) : existing.status === 'pending' ? (
          <ToggleRow label="Post it now" detail="Updates balances and budgets." value={postNow} onChange={setPostNow} disabled={future} />
        ) : null}
        <Field label="Notes" value={notes} onChangeText={setNotes} placeholder="Optional" multiline maxLength={2000} style={{ minHeight: 70, textAlignVertical: 'top' }} />
        {existing && existing.status === 'posted' ? (
          <Txt variant="caption" faint>
            Changes to a posted transaction are recorded as a correction, so its history stays intact.
          </Txt>
        ) : null}
      </Stack>
    </Screen>
  );
}
