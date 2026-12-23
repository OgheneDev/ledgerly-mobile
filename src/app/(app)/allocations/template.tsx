import { Stack as RouterStack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { AllocationLines, buildLines, lineFromTemplateItem, newLine, type AllocationLine } from '../../../components/allocation-lines';
import { FormSkeleton } from '../../../components/skeletons';
import { Button, ErrorBanner, Field, Screen, Stack, Txt } from '../../../components/ui';
import { useAllocationTemplates, useWrite, wsPath } from '../../../lib/queries';
import { space, useColors } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function TemplateEditor() {
  const c = useColors();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { workspace } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const templates = useAllocationTemplates(workspaceId);
  const existing = templates.data?.find((t) => t.id === id);
  const write = useWrite();

  const [name, setName] = useState('');
  const [lines, setLines] = useState<AllocationLine[]>([newLine()]);
  const [loaded, setLoaded] = useState(!id);
  const [touched, setTouched] = useState(false);

  // Fill the form from the saved template once it has loaded.
  if (existing && !loaded) {
    setName(existing.name);
    setLines(existing.items.map(lineFromTemplateItem));
    setLoaded(true);
  }

  if (id && !loaded) return <FormSkeleton />;
  const built = buildLines(lines, true);

  async function save() {
    setTouched(true);
    if (!name.trim() || built.error || !built.items) return;
    try {
      if (existing) {
        await write.mutateAsync({
          path: wsPath(workspaceId, `/allocations/templates/${existing.id}`),
          method: 'PATCH',
          body: { name: name.trim(), items: built.items },
        });
      } else {
        await write.mutateAsync({ path: wsPath(workspaceId, '/allocations/templates'), body: { name: name.trim(), items: built.items } });
      }
      router.back();
    } catch {
      // shown in the banner
    }
  }

  function archive() {
    if (!existing) return;
    Alert.alert('Delete this template?', "Plans already made from it aren't affected.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await write.mutateAsync({ path: wsPath(workspaceId, `/allocations/templates/${existing.id}/archive`) });
            router.back();
          } catch {
            // shown in the banner
          }
        },
      },
    ]);
  }

  return (
    <Screen
      footer={
        <Stack gap={space.sm}>
          <Button title="Save template" onPress={save} loading={write.isPending} />
          {existing ? <Button title="Delete template" variant="ghost" onPress={archive} /> : null}
        </Stack>
      }
    >
      <RouterStack.Screen options={{ title: existing ? 'Edit template' : 'New template' }} />
      <Stack gap={space.lg}>
        <ErrorBanner error={write.error} />
        <Field label="Template name" value={name} onChangeText={setName} placeholder="e.g. Client payments" error={touched && !name.trim() ? 'Name the template' : undefined} />
        <Txt variant="caption" muted>
          Percentages are of the whole payment. Together, the lines can’t come to more than the payment; anything left over stays unplanned.
        </Txt>
        <AllocationLines workspaceId={workspaceId} lines={lines} onChange={setLines} allowPercent />
        {touched && built.error ? (
          <Txt variant="caption" color={c.danger}>
            {built.error}
          </Txt>
        ) : null}
      </Stack>
    </Screen>
  );
}
