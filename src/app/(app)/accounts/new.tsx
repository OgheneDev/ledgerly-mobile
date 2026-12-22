import { useRouter } from 'expo-router';
import { useAccountForm } from '../../../components/account-form';
import { Button, ErrorBanner, Screen, Stack } from '../../../components/ui';
import { todayIn } from '../../../lib/dates';
import { useWrite, wsPath } from '../../../lib/queries';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function NewAccount() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const form = useAccountForm(todayIn(workspace?.timezone));
  const write = useWrite();

  async function submit() {
    const draft = form.build();
    if (!draft || !workspace) return;
    try {
      await write.mutateAsync({ path: wsPath(workspace.id, '/accounts'), body: draft });
      router.back();
    } catch {
      // shown in the banner
    }
  }

  return (
    <Screen footer={<Button title="Add account" onPress={submit} loading={write.isPending} />}>
      <Stack gap={space.lg}>
        <ErrorBanner error={write.error} />
        {form.render(write.error)}
      </Stack>
    </Screen>
  );
}
