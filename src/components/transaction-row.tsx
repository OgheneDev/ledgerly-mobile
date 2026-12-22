import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { formatShortDate } from '../lib/dates';
import { formatNaira } from '../lib/money';
import type { Transaction } from '../lib/types';
import { space, useColors } from '../lib/theme';
import { CategoryIcon, direction, systemCodeLabel, TransactionIcon } from './labels';
import { Badge, ListItem, Txt } from './ui';

export function TransactionRow({ t, accountName }: { t: Transaction; accountName?: (id: string) => string | undefined }) {
  const c = useColors();
  const router = useRouter();
  const d = direction(t);
  const category =
    t.kind === 'transfer'
      ? `${accountName?.(t.accountId) ?? 'Account'} → ${accountName?.(t.counterAccountId ?? '') ?? 'Account'}`
      : t.systemCode && systemCodeLabel[t.systemCode]
        ? systemCodeLabel[t.systemCode]
        : t.splits.length > 1
        ? `${t.splits.length} categories`
        : (t.splits[0]?.categoryName ?? accountName?.(t.accountId));
  // A single-category income or expense shows its category's icon; transfers, splits and system moves show the direction.
  const singleCategory = t.kind !== 'transfer' && !t.systemCode && t.splits.length === 1 ? t.splits[0].categoryName : null;
  return (
    <ListItem
      icon={singleCategory ? <CategoryIcon name={singleCategory} /> : <TransactionIcon t={t} />}
      title={t.description}
      subtitle={[formatShortDate(t.occurredOn), category].filter(Boolean).join(' · ')}
      onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: t.id } })}
      right={
        <View style={{ alignItems: 'flex-end', gap: 3, marginLeft: space.sm }}>
          <Txt
            variant="label"
            weight="semibold"
            color={t.status === 'voided' ? c.textFaint : d === 'in' ? c.income : d === 'move' ? c.text : c.text}
            style={t.status === 'voided' ? { textDecorationLine: 'line-through' } : undefined}
          >
            {d === 'in' ? '+' : d === 'out' ? '-' : ''}
            {formatNaira(t.amountKobo)}
          </Txt>
          {t.status !== 'posted' ? <Badge label={t.status === 'pending' ? 'Pending' : 'Voided'} tone={t.status === 'pending' ? 'warning' : 'neutral'} /> : null}
        </View>
      }
    />
  );
}
