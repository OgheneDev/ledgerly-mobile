import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, ErrorBanner, Field, Screen, SectionHeader, Segmented, SelectField, Stack, Txt } from '../../../components/ui';
import { useMe, useWrite } from '../../../lib/queries';
import type { Theme } from '../../../lib/types';
import { space } from '../../../lib/theme';
import { useWorkspace } from '../../../lib/workspace';

export default function Profile() {
  const me = useMe();
  const { workspaces } = useWorkspace();
  const write = useWrite();
  const [fullName, setFullName] = useState(me.data?.fullName ?? '');
  const theme = me.data?.preferences?.theme ?? 'light';
  const defaultWorkspaceId = me.data?.preferences?.defaultWorkspaceId ?? workspaces.find((w) => w.type === 'personal')?.id ?? '';

  const patch = (body: Record<string, unknown>) => write.mutate({ path: '/me', method: 'PATCH', body });

  return (
    <Screen>
      <Stack gap={space.lg}>
        <ErrorBanner error={write.error} />
        <Card>
          <Stack gap={space.md}>
            <Field label="Full name" value={fullName} onChangeText={setFullName} autoComplete="name" />
            <View>
              <Txt variant="label" muted>
                Email
              </Txt>
              <Txt style={{ marginTop: 4 }}>{me.data?.email}</Txt>
            </View>
            <Button
              title="Save name"
              size="sm"
              onPress={() => patch({ fullName: fullName.trim() })}
              disabled={fullName.trim().length < 2 || fullName.trim() === me.data?.fullName}
              loading={write.isPending}
            />
          </Stack>
        </Card>

        <SectionHeader title="Appearance" />
        <Segmented<Theme>
          value={theme}
          onChange={(value) => patch({ theme: value })}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
            { value: 'system', label: 'System' },
          ]}
        />

        <SectionHeader title="Default workspace" />
        <SelectField
          label="Open the app in"
          value={defaultWorkspaceId}
          options={workspaces.map((w) => ({ value: w.id, label: w.name, detail: w.type === 'business' ? 'Business' : 'Personal' }))}
          onChange={(value) => patch({ defaultWorkspaceId: value })}
        />
      </Stack>
    </Screen>
  );
}
