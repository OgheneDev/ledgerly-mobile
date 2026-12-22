import { useRouter } from 'expo-router';
import { Bell, Briefcase, Check, ChevronDown, User } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useUnreadCount } from '../lib/queries';
import { space, useColors } from '../lib/theme';
import { useWorkspace } from '../lib/workspace';
import { Button, IconBadge, IconButton, Row, Sheet, Txt } from './ui';

/** Header for tab screens: the workspace switcher, always in reach, plus notifications. */
export function WorkspaceHeader({ title, right }: { title?: string; right?: ReactNode }) {
  const c = useColors();
  const router = useRouter();
  const { workspace, workspaces, select } = useWorkspace();
  const unread = useUnreadCount();
  const [open, setOpen] = useState(false);

  return (
    <View style={{ gap: space.md, marginBottom: space.lg }}>
      <Row justify="space-between">
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Workspace: ${workspace?.name}. Switch workspace`}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingVertical: 6,
            paddingHorizontal: 10,
            marginLeft: -10,
            borderRadius: 10,
            backgroundColor: pressed ? c.surfaceMuted : 'transparent',
            flexShrink: 1,
          })}
        >
          {workspace?.type === 'business' ? <Briefcase size={16} color={c.primary} /> : <User size={16} color={c.primary} />}
          <Txt variant="label" weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>
            {workspace?.name ?? 'Workspace'}
          </Txt>
          <ChevronDown size={16} color={c.textMuted} />
        </Pressable>
        <Row gap={space.sm}>
          {right}
          <IconButton label="Notifications" onPress={() => router.push('/notifications')} badge={unread.data}>
            <Bell size={18} color={c.text} />
          </IconButton>
        </Row>
      </Row>
      {title ? <Txt variant="title">{title}</Txt> : null}

      <Sheet visible={open} onClose={() => setOpen(false)} title="Switch workspace">
        <View style={{ paddingBottom: space.md }}>
          {workspaces.map((w) => (
            <Pressable
              key={w.id}
              onPress={() => {
                select(w.id);
                setOpen(false);
              }}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                paddingHorizontal: space.lg,
                paddingVertical: space.md,
                backgroundColor: pressed ? c.surfaceMuted : 'transparent',
              })}
            >
              <IconBadge tone={w.type === 'business' ? 'accent' : 'income'}>
                {w.type === 'business' ? <Briefcase size={18} color={c.text} /> : <User size={18} color={c.primary} />}
              </IconBadge>
              <View style={{ flex: 1 }}>
                <Txt variant="label">{w.name}</Txt>
                <Txt variant="caption" muted>
                  {w.type === 'business' ? 'Business' : 'Personal'}
                  {w.role === 'viewer' ? ' · View only' : ''}
                </Txt>
              </View>
              {w.id === workspace?.id ? <Check size={18} color={c.primary} /> : null}
            </Pressable>
          ))}
          <View style={{ paddingHorizontal: space.lg, paddingTop: space.md }}>
            <Button
              title="Manage workspaces"
              variant="secondary"
              onPress={() => {
                setOpen(false);
                router.push('/workspaces');
              }}
            />
          </View>
        </View>
      </Sheet>
    </View>
  );
}
