import { Smartphone } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { Badge, Button, Card, Divider, ErrorBanner, Field, IconBadge, ListItem, Screen, SectionHeader, Sheet, SkeletonList, Stack, Txt } from '../../../components/ui';
import { api } from '../../../lib/api';
import { formatTimestamp } from '../../../lib/dates';
import { useMe, useSessions, useWrite } from '../../../lib/queries';
import { useSession } from '../../../lib/session';
import { space, useColors } from '../../../lib/theme';

export default function Security() {
  const c = useColors();
  const sessions = useSessions();
  const me = useMe();
  const { signOut } = useSession();
  const write = useWrite();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function changePassword() {
    try {
      await write.mutateAsync({ path: '/me/password', body: { currentPassword: current, newPassword: next } });
      setCurrent('');
      setNext('');
      Alert.alert('Password changed');
      void sessions.refetch();
    } catch {
      // shown in the banner
    }
  }

  function revoke(id: string) {
    Alert.alert('Sign out this device?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => api(`/me/sessions/${id}`, { method: 'DELETE' }).then(() => sessions.refetch()),
      },
    ]);
  }

  function revokeOthers() {
    Alert.alert('Sign out all other devices?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out others', style: 'destructive', onPress: () => api('/me/sessions', { method: 'DELETE' }).then(() => sessions.refetch()) },
    ]);
  }

  return (
    <Screen>
      <Stack gap={space.lg}>
        <ErrorBanner error={write.error} />
        <Card>
          <Stack gap={space.md}>
            <Txt variant="heading">Change password</Txt>
            {/* Hidden username so the OS ties the new (suggested) password to this account. */}
            <TextInput
              value={me.data?.email ?? ''}
              autoComplete="username"
              textContentType="username"
              editable={false}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              pointerEvents="none"
              style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
            />
            <Field
              label="Current password"
              value={current}
              onChangeText={setCurrent}
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
            />
            <Field
              label="New password"
              value={next}
              onChangeText={setNext}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              passwordRules="minlength: 8;"
              hint="At least 8 characters"
            />
            <Button title="Change password" size="sm" onPress={changePassword} loading={write.isPending} disabled={!current || next.length < 8} />
          </Stack>
        </Card>

        <SectionHeader title="Signed-in devices" action={(sessions.data?.length ?? 0) > 1 ? 'Sign out others' : undefined} onAction={revokeOthers} />
        <Card padded={false}>
          {sessions.isPending ? <SkeletonList rows={2} /> : null}
          {(sessions.data ?? []).map((s, i) => (
            <View key={s.id}>
              {i > 0 ? <Divider inset={66} /> : null}
              <ListItem
                icon={
                  <IconBadge>
                    <Smartphone size={18} color={c.primary} />
                  </IconBadge>
                }
                title={s.deviceName ?? s.userAgent?.slice(0, 40) ?? 'Unknown device'}
                subtitle={`Last active ${formatTimestamp(s.lastSeenAt)}`}
                onPress={s.current ? undefined : () => revoke(s.id)}
                right={s.current ? <Badge label="This device" tone="success" /> : null}
              />
            </View>
          ))}
        </Card>

        <SectionHeader title="Danger zone" />
        <Button title="Delete my account" variant="danger" onPress={() => setDeleting(true)} />
      </Stack>
      {deleting ? <DeleteAccount onClose={() => setDeleting(false)} onDeleted={signOut} /> : null}
    </Screen>
  );
}

function DeleteAccount({ onClose, onDeleted }: { onClose: () => void; onDeleted: () => Promise<void> }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await api('/me', { method: 'DELETE', body: { password } });
      await onDeleted();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible onClose={onClose} title="Delete account">
      <Stack gap={space.md} style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
        <Txt muted>This closes your Ledgerly account and signs you out everywhere. Enter your password to confirm.</Txt>
        <ErrorBanner error={error} />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
        <Button
          title="Delete my account"
          variant="danger"
          loading={busy}
          disabled={!password}
          onPress={() =>
            Alert.alert('Delete your account?', 'This cannot be undone.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: confirm },
            ])
          }
        />
      </Stack>
    </Sheet>
  );
}
