import * as DocumentPicker from 'expo-document-picker';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FileSpreadsheet } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  Divider,
  ErrorBanner,
  Field,
  IconBadge,
  Row,
  Screen,
  SectionHeader,
  Segmented,
  SelectField,
  Stack,
  Txt,
} from '../../../components/ui';
import { api, filePart } from '../../../lib/api';
import { useAccounts, wsPath } from '../../../lib/queries';
import type { CsvMapping, CsvPreview, DateFormat, ImportBatch } from '../../../lib/types';
import { space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

const FORMATS: { value: DateFormat; example: string }[] = [
  { value: 'DD/MM/YYYY', example: '31/12/2026' },
  { value: 'YYYY-MM-DD', example: '2026-12-31' },
  { value: 'DD-MMM-YYYY', example: '31-Dec-2026' },
  { value: 'MM/DD/YYYY', example: '12/31/2026' },
];

type Picked = { uri: string; name: string; type: string };

/** Guesses the date format from the sample so the common case needs no change. */
function guessFormat(values: string[]): DateFormat {
  const v = values.find(Boolean)?.trim() ?? '';
  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(v)) return 'YYYY-MM-DD';
  if (/^\d{1,2}[-/ ][A-Za-z]{3}/.test(v)) return 'DD-MMM-YYYY';
  const m = /^(\d{1,2})\/(\d{1,2})\//.exec(v);
  if (m && Number(m[2]) > 12) return 'MM/DD/YYYY';
  return 'DD/MM/YYYY';
}

export default function NewImport() {
  const c = useColors();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const accounts = useAccounts(workspaceId);

  const params = useLocalSearchParams<{ accountId?: string }>();
  const [accountId, setAccountId] = useState(params.accountId ?? '');
  const [file, setFile] = useState<Picked | null>(null);
  const [preview, setPreview] = useState<CsvPreview | null>(null);
  const [skipRows, setSkipRows] = useState('0');
  const [mode, setMode] = useState<'single' | 'split'>('single');
  const [mapping, setMapping] = useState<Partial<CsvMapping>>({ dateFormat: 'DD/MM/YYYY' });
  const [busy, setBusy] = useState<'preview' | 'upload' | null>(null);
  const [error, setError] = useState<unknown>(null);

  const accountOptions = useMemo(() => (accounts.data?.accounts ?? []).map((a) => ({ value: a.id, label: a.name })), [accounts.data]);
  const columns = useMemo(() => (preview?.headers ?? []).map((h) => ({ value: h, label: h })), [preview]);
  const skip = Math.max(0, Math.min(50, Number.parseInt(skipRows, 10) || 0));

  async function readPreview(picked: Picked, skipCount: number) {
    setBusy('preview');
    setError(null);
    try {
      const form = new FormData();
      form.append('file', filePart(picked.uri, picked.name, picked.type));
      form.append('skipRows', String(skipCount));
      const result = await api<CsvPreview>(wsPath(workspaceId, '/imports/csv/preview'), { method: 'POST', form });
      setPreview(result);
      const s = result.suggestedMapping;
      const split = !!(s.debit && s.credit);
      setMode(split ? 'split' : 'single');
      setMapping({
        date: s.date,
        description: s.description,
        amount: split ? undefined : s.amount,
        debit: s.debit,
        credit: s.credit,
        dateFormat: guessFormat(result.sample.map((r) => (s.date ? r[s.date] : ''))),
      });
    } catch (e) {
      setPreview(null);
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  async function pick() {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel', 'text/plain', '*/*'],
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    const picked = { uri: asset.uri, name: asset.name || 'statement.csv', type: asset.mimeType || 'text/csv' };
    setFile(picked);
    await readPreview(picked, skip);
  }

  const ready =
    !!accountId &&
    !!file &&
    !!mapping.date &&
    !!mapping.description &&
    (mode === 'single' ? !!mapping.amount : !!mapping.debit && !!mapping.credit && mapping.debit !== mapping.credit);

  async function upload() {
    if (!ready || !file) return;
    setBusy('upload');
    setError(null);
    try {
      const body: CsvMapping = {
        date: mapping.date!,
        description: mapping.description!,
        dateFormat: mapping.dateFormat ?? 'DD/MM/YYYY',
        skipRows: skip,
        ...(mode === 'single' ? { amount: mapping.amount } : { debit: mapping.debit, credit: mapping.credit }),
      };
      const form = new FormData();
      form.append('file', filePart(file.uri, file.name, file.type));
      form.append('accountId', accountId);
      form.append('mapping', JSON.stringify(body));
      const batch = await api<ImportBatch>(wsPath(workspaceId, '/imports/csv'), { method: 'POST', form });
      void queryClient.invalidateQueries({ queryKey: ['ws', workspaceId, 'imports'] });
      router.replace({ pathname: '/imports/[id]', params: { id: batch.id } });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  const set = (key: keyof CsvMapping) => (value: string) => setMapping((m) => ({ ...m, [key]: value }));

  return (
    <Screen
      footer={
        preview ? <Button title="Read the file" onPress={upload} loading={busy === 'upload'} disabled={!ready} /> : undefined
      }
    >
      <Stack gap={space.lg}>
        <ErrorBanner error={error} />
        <SelectField
          label="Import into"
          value={accountId}
          options={accountOptions}
          onChange={setAccountId}
          placeholder="Choose the account this statement is for"
        />
        <Card onPress={pick}>
          <Row gap={space.md}>
            <IconBadge>
              <FileSpreadsheet size={18} color={c.primary} />
            </IconBadge>
            <View style={{ flex: 1 }}>
              <Txt variant="label">{file ? file.name : 'Choose a CSV file'}</Txt>
              <Txt variant="caption" muted>
                {preview ? `${preview.rowCount} rows found · tap to choose another` : 'Up to 2 MB and 2,000 rows'}
              </Txt>
            </View>
          </Row>
        </Card>
        {busy === 'preview' ? <Txt muted>Reading the file…</Txt> : null}

        {preview ? (
          <>
            <Field
              label="Lines above the column headings"
              value={skipRows}
              onChangeText={(t) => setSkipRows(t.replace(/\D/g, '').slice(0, 2))}
              keyboardType="number-pad"
              hint="Some banks put the account name and dates above the table. Change this if the columns below look wrong."
              onEndEditing={() => file && readPreview(file, skip)}
            />

            <SectionHeader title="Match the columns" />
            <SelectField label="Date" value={mapping.date} options={columns} onChange={set('date')} />
            <View style={{ gap: 6 }}>
              <Txt variant="label" muted>
                Date format
              </Txt>
              <Row wrap>
                {FORMATS.map((f) => (
                  <Chip
                    key={f.value}
                    label={f.example}
                    selected={mapping.dateFormat === f.value}
                    onPress={() => setMapping((m) => ({ ...m, dateFormat: f.value }))}
                  />
                ))}
              </Row>
            </View>
            <SelectField label="Description" value={mapping.description} options={columns} onChange={set('description')} />
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: 'single', label: 'One amount column' },
                { value: 'split', label: 'Money in and out' },
              ]}
            />
            {mode === 'single' ? (
              <SelectField
                label="Amount"
                value={mapping.amount}
                options={columns}
                onChange={set('amount')}
                hint="Negative amounts, or ones in brackets, are spending. Positive ones are income."
              />
            ) : (
              <>
                <SelectField label="Money out (debit)" value={mapping.debit} options={columns} onChange={set('debit')} />
                <SelectField label="Money in (credit)" value={mapping.credit} options={columns} onChange={set('credit')} />
              </>
            )}

            <SectionHeader title="First rows" />
            <Card padded={false}>
              {preview.sample.slice(0, 4).map((r, i) => {
                const amount =
                  mode === 'single'
                    ? (mapping.amount ? r[mapping.amount] : '')
                    : [mapping.credit && r[mapping.credit] ? `in ${r[mapping.credit]}` : '', mapping.debit && r[mapping.debit] ? `out ${r[mapping.debit]}` : '']
                        .filter(Boolean)
                        .join(' ');
                return (
                  <View key={i}>
                    {i > 0 ? <Divider /> : null}
                    <View style={{ padding: space.md, gap: 2 }}>
                      <Row justify="space-between">
                        <Txt variant="caption" muted>
                          {mapping.date ? r[mapping.date] : '—'}
                        </Txt>
                        <Txt variant="caption" weight="semibold">
                          {amount || '—'}
                        </Txt>
                      </Row>
                      <Txt variant="label" numberOfLines={1}>
                        {mapping.description ? r[mapping.description] : '—'}
                      </Txt>
                    </View>
                  </View>
                );
              })}
            </Card>
          </>
        ) : null}
      </Stack>
    </Screen>
  );
}
