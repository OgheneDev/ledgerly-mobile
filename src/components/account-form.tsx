import { useState } from 'react';
import { ApiError } from '../lib/api';
import { isIsoDate } from '../lib/dates';
import { parseSignedNaira } from '../lib/money';
import type { AccountType } from '../lib/types';
import { space } from '../lib/theme';
import { accountTypeOptions } from './labels';
import { DateField, Field, MoneyField, SelectField, Stack } from './ui';

export type AccountDraft = {
  name: string;
  accountType: AccountType;
  institution?: string;
  openingBalanceKobo: number;
  openingBalanceDate: string;
};

/** Shared by onboarding and "New account". Returns null and shows errors when invalid. */
export function useAccountForm(today: string) {
  const [name, setName] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('bank');
  const [institution, setInstitution] = useState('');
  const [opening, setOpening] = useState('');
  const [date, setDate] = useState(today);
  const [touched, setTouched] = useState(false);

  const balance = opening.trim() === '' ? 0 : parseSignedNaira(opening);
  const errors = {
    name: !name.trim() ? 'Give the account a name' : undefined,
    opening: balance === null ? 'Enter an amount like 25,000.00' : undefined,
    date: !isIsoDate(date) ? 'Use the format YYYY-MM-DD' : undefined,
  };

  const build = (): AccountDraft | null => {
    setTouched(true);
    if (errors.name || errors.opening || errors.date || balance === null) return null;
    return {
      name: name.trim(),
      accountType,
      institution: institution.trim() || undefined,
      openingBalanceKobo: balance,
      openingBalanceDate: date,
    };
  };

  const render = (apiError?: unknown) => {
    const fromApi = (f: string) => (apiError instanceof ApiError ? apiError.field(f) : undefined);
    return (
      <Stack gap={space.lg}>
        <Field
          label="Account name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. GTBank Salary, Opay, Cash"
          error={(touched && errors.name) || fromApi('name')}
        />
        <SelectField label="Type" value={accountType} options={accountTypeOptions} onChange={(v) => setAccountType(v as AccountType)} />
        <Field label="Bank or provider" value={institution} onChangeText={setInstitution} placeholder="Optional" />
        <MoneyField
          label="Current balance"
          value={opening}
          onChangeText={setOpening}
          allowNegative
          hint={accountType === 'credit' ? 'For a card you owe on, start with a minus sign.' : 'What the account holds on the date below.'}
          error={(touched && errors.opening) || fromApi('openingBalanceKobo')}
        />
        <DateField label="Balance as of" value={date} onChange={setDate} today={today} error={touched ? errors.date : undefined} />
      </Stack>
    );
  };

  return { build, render };
}
