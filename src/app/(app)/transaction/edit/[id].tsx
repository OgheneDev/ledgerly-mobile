import { useLocalSearchParams } from 'expo-router';
import { TransactionForm } from '../../../../components/transaction-form';
import { FormSkeleton } from '../../../../components/skeletons';
import { ErrorState } from '../../../../components/ui';
import { useTransaction } from '../../../../lib/queries';
import { useWorkspaceId } from '../../../../lib/workspace';

export default function EditTransaction() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const transaction = useTransaction(useWorkspaceId(), id);
  if (transaction.isPending) return <FormSkeleton />;
  if (transaction.isError) return <ErrorState error={transaction.error} onRetry={() => transaction.refetch()} />;
  return <TransactionForm existing={transaction.data} />;
}
