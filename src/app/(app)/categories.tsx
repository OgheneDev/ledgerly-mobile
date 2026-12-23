import { useState } from 'react';
import { Alert, View } from 'react-native';
import { ListCardSkeleton } from '../../components/skeletons';
import { Badge, Button, Card, Divider, ErrorBanner, ErrorState, Field, ListItem, Row, Screen, Segmented, Sheet, Stack, ToggleRow, Txt } from '../../components/ui';
import { useCategories, useWrite, wsPath } from '../../lib/queries';
import type { Category, CategoryKind } from '../../lib/types';
import { space } from '../../lib/theme';
import { useWorkspace } from '../../lib/workspace';

export default function Categories() {
  const { workspace, canEdit } = useWorkspace();
  const workspaceId = workspace?.id ?? '';
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [showArchived, setShowArchived] = useState(false);
  const categories = useCategories(workspaceId, kind, showArchived);
  const write = useWrite();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<Category | null>(null);

  async function add() {
    if (!name.trim()) return;
    try {
      await write.mutateAsync({ path: wsPath(workspaceId, '/categories'), body: { name: name.trim(), kind } });
      setName('');
    } catch {
      // shown in the banner
    }
  }

  return (
    <Screen onRefresh={() => categories.refetch()}>
      <Stack gap={space.lg}>
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: 'expense', label: 'Expense' },
            { value: 'income', label: 'Income' },
          ]}
        />
        {canEdit ? (
          <Card>
            <Stack gap={space.sm}>
              <ErrorBanner error={editing ? null : write.error} />
              <Field label={`New ${kind} category`} value={name} onChangeText={setName} placeholder={kind === 'expense' ? 'e.g. Fuel' : 'e.g. Consulting'} onSubmitEditing={add} />
              <Button title="Add" size="sm" onPress={add} loading={write.isPending && !editing} disabled={!name.trim()} />
            </Stack>
          </Card>
        ) : null}
        {categories.isPending ? (
          <ListCardSkeleton rows={8} icon={false} />
        ) : categories.isError ? (
          <ErrorState error={categories.error} onRetry={() => categories.refetch()} />
        ) : (
          <Card padded={false}>
            {categories.data.map((cat, i) => (
              <View key={cat.id}>
                {i > 0 ? <Divider /> : null}
                <ListItem
                  title={cat.name}
                  onPress={canEdit && !cat.isSystem ? () => setEditing(cat) : undefined}
                  chevron={canEdit && !cat.isSystem}
                  right={
                    <Row>
                      {cat.isSystem ? <Badge label="Built in" /> : null}
                      {cat.archivedAt ? <Badge label="Archived" /> : null}
                    </Row>
                  }
                />
              </View>
            ))}
          </Card>
        )}
        <ToggleRow label="Show archived" value={showArchived} onChange={setShowArchived} />
      </Stack>
      {editing ? <EditCategory workspaceId={workspaceId} category={editing} onClose={() => setEditing(null)} /> : null}
    </Screen>
  );
}

function EditCategory({ workspaceId, category, onClose }: { workspaceId: string; category: Category; onClose: () => void }) {
  const write = useWrite();
  const [name, setName] = useState(category.name);
  const path = wsPath(workspaceId, `/categories/${category.id}`);

  async function save(body: Record<string, unknown>) {
    try {
      await write.mutateAsync({ path, method: 'PATCH', body });
      onClose();
    } catch {
      // shown below
    }
  }

  return (
    <Sheet visible onClose={onClose} title="Edit category">
      <Stack gap={space.md} style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
        <ErrorBanner error={write.error} />
        <Field label="Name" value={name} onChangeText={setName} />
        <Button title="Save" onPress={() => save({ name: name.trim() })} loading={write.isPending} disabled={!name.trim() || name.trim() === category.name} />
        <Button
          title={category.archivedAt ? 'Restore' : 'Archive'}
          variant={category.archivedAt ? 'secondary' : 'danger'}
          onPress={() =>
            category.archivedAt
              ? save({ archived: false })
              : Alert.alert('Archive category?', 'Past transactions keep it; it just stops being offered for new ones.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Archive', style: 'destructive', onPress: () => save({ archived: true }) },
                ])
          }
        />
        <Txt variant="caption" faint>
          Built-in categories can’t be changed.
        </Txt>
      </Stack>
    </Sheet>
  );
}
