import { Briefcase, Check, User } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Badge, Button, Card, Divider, ErrorBanner, Field, IconBadge, ListItem, Screen, SectionHeader, Sheet, Stack, Txt } from '../../components/ui';
import { useWrite } from '../../lib/queries';
import type { Workspace } from '../../lib/types';
import { space, useColors } from '../../lib/theme';
import { useWorkspace } from '../../lib/workspace';

export default function Workspaces() {
  const c = useColors();
  const { workspace: current, workspaces, select } = useWorkspace();
  const write = useWrite<{ id: string }>();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<Workspace | null>(null);

  async function create() {
    if (!name.trim()) return;
    try {
      const created = await write.mutateAsync({ path: '/workspaces', body: { name: name.trim() } });
      setName('');
      if (created?.id) select(created.id);
    } catch {
      // shown in the banner
    }
  }

  return (
    <Screen>
      <Stack gap={space.lg}>
        <Txt muted>Each workspace has its own accounts, budgets, goals and reports. Personal records never appear in business reports, and the other way round.</Txt>
        <Card padded={false}>
          {workspaces.map((w, i) => (
            <View key={w.id}>
              {i > 0 ? <Divider inset={66} /> : null}
              <ListItem
                icon={
                  <IconBadge tone={w.type === 'business' ? 'accent' : 'income'}>
                    {w.type === 'business' ? <Briefcase size={18} color={c.text} /> : <User size={18} color={c.primary} />}
                  </IconBadge>
                }
                title={w.name}
                subtitle={`${w.type === 'business' ? 'Business' : 'Personal'} · ${w.timezone}`}
                onPress={() => select(w.id)}
                right={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    {w.role === 'viewer' ? <Badge label="View only" /> : null}
                    {w.id === current?.id ? <Check size={18} color={c.primary} /> : null}
                    {w.role === 'owner' ? (
                      <Button title="Edit" size="sm" variant="ghost" onPress={() => setEditing(w)} />
                    ) : null}
                  </View>
                }
              />
            </View>
          ))}
        </Card>

        <SectionHeader title="Add a business workspace" />
        <Card>
          <Stack gap={space.sm}>
            <ErrorBanner error={editing ? null : write.error} />
            <Field label="Business name" value={name} onChangeText={setName} placeholder="e.g. Obi Studio" />
            <Button title="Create workspace" onPress={create} loading={write.isPending && !editing} disabled={!name.trim()} />
          </Stack>
        </Card>
      </Stack>
      {editing ? <EditWorkspace workspace={editing} onClose={() => setEditing(null)} /> : null}
    </Screen>
  );
}

function EditWorkspace({ workspace, onClose }: { workspace: Workspace; onClose: () => void }) {
  const write = useWrite();
  const { select, workspaces } = useWorkspace();
  const [name, setName] = useState(workspace.name);

  async function save() {
    try {
      await write.mutateAsync({ path: `/workspaces/${workspace.id}`, method: 'PATCH', body: { name: name.trim() } });
      onClose();
    } catch {
      // shown below
    }
  }

  function archive() {
    Alert.alert(`Archive ${workspace.name}?`, 'It will no longer be reachable in the app. Its records are kept.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Archive',
        style: 'destructive',
        onPress: async () => {
          try {
            await write.mutateAsync({ path: `/workspaces/${workspace.id}/archive` });
            const personal = workspaces.find((w) => w.type === 'personal');
            if (personal) select(personal.id);
            onClose();
          } catch {
            // shown below
          }
        },
      },
    ]);
  }

  return (
    <Sheet visible onClose={onClose} title="Edit workspace">
      <Stack gap={space.md} style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
        <ErrorBanner error={write.error} />
        <Field label="Name" value={name} onChangeText={setName} />
        <Button title="Save" onPress={save} loading={write.isPending} disabled={!name.trim() || name.trim() === workspace.name} />
        {workspace.type === 'business' ? <Button title="Archive workspace" variant="danger" onPress={archive} /> : null}
      </Stack>
    </Sheet>
  );
}
