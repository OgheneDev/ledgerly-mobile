import { useRouter } from 'expo-router';
import { Bell, Briefcase, FileSpreadsheet, LogOut, Palette, PiggyBank, Repeat, Shield, Tags, Wallet } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Alert, View } from 'react-native';
import { WorkspaceHeader } from '../../../components/workspace-header';
import { Card, Divider, IconBadge, ListItem, Screen, SectionHeader, Txt } from '../../../components/ui';
import { API_URL } from '../../../lib/api';
import { useMe } from '../../../lib/queries';
import { useSession } from '../../../lib/session';
import { space, useColors } from '../../../lib/theme';

export default function More() {
  const c = useColors();
  const router = useRouter();
  const me = useMe();
  const { signOut } = useSession();

  const item = (icon: ReactNode, title: string, subtitle: string | undefined, href: Parameters<typeof router.push>[0]) => (
    <ListItem icon={<IconBadge>{icon}</IconBadge>} title={title} subtitle={subtitle} chevron onPress={() => router.push(href)} />
  );

  return (
    <Screen safeTop>
      <WorkspaceHeader title="More" />
      <Card onPress={() => router.push('/settings/profile')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: c.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Txt variant="heading" color={c.primary}>
              {(me.data?.fullName ?? '?')
                .split(' ')
                .map((p) => p[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </Txt>
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="heading">{me.data?.fullName}</Txt>
            <Txt variant="caption" muted>
              {me.data?.email}
            </Txt>
          </View>
        </View>
      </Card>

      <SectionHeader title="This workspace" />
      <Card padded={false}>
        {item(<Wallet size={18} color={c.primary} />, 'Accounts', 'Balances, history, archive', '/accounts')}
        <Divider inset={66} />
        {item(<Tags size={18} color={c.primary} />, 'Categories', 'Income and expense categories', '/categories')}
        <Divider inset={66} />
        {item(<Briefcase size={18} color={c.primary} />, 'Workspaces', 'Personal and business', '/workspaces')}
      </Card>

      <SectionHeader title="Tools" />
      <Card padded={false}>
        {item(<FileSpreadsheet size={18} color={c.primary} />, 'Import a bank statement', 'CSV import with duplicate checks', '/imports')}
        <Divider inset={66} />
        {item(<Repeat size={18} color={c.primary} />, 'Recurring transactions', 'Salary, rent, subscriptions', '/recurring')}
        <Divider inset={66} />
        {item(<PiggyBank size={18} color={c.primary} />, 'Income allocation', 'Divide each payment you receive', '/allocations')}
      </Card>

      <SectionHeader title="Settings" />
      <Card padded={false}>
        {item(<Palette size={18} color={c.primary} />, 'Profile & appearance', 'Name, theme, default workspace', '/settings/profile')}
        <Divider inset={66} />
        {item(<Bell size={18} color={c.primary} />, 'Notifications', 'Budget, bill and goal alerts', '/settings/notifications')}
        <Divider inset={66} />
        {item(<Shield size={18} color={c.primary} />, 'Security', 'Password and signed-in devices', '/settings/security')}
      </Card>

      <Card padded={false} style={{ marginTop: space.xl }}>
        <ListItem
          icon={
            <IconBadge tone="expense">
              <LogOut size={18} color={c.expense} />
            </IconBadge>
          }
          title="Sign out"
          onPress={() =>
            Alert.alert('Sign out?', undefined, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Sign out', style: 'destructive', onPress: signOut },
            ])
          }
        />
      </Card>
      {__DEV__ ? (
        <Txt variant="caption" faint align="center" style={{ marginTop: space.lg }}>
          API: {API_URL}
        </Txt>
      ) : null}
    </Screen>
  );
}
