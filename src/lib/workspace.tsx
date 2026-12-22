import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMe, useWorkspaces } from './queries';
import type { Workspace } from './types';

const KEY = 'ledgerly.workspace';

type WorkspaceValue = {
  workspace: Workspace | null;
  workspaces: Workspace[];
  loading: boolean;
  canEdit: boolean;
  select: (id: string) => void;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

/** Personal and business records never mix: every screen reads the selected workspace. */
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const me = useMe();
  const list = useWorkspaces();
  const [selected, setSelected] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then(setSelected)
      .catch(() => undefined)
      .finally(() => setRestored(true));
  }, []);

  const workspaces = useMemo(() => list.data ?? [], [list.data]);
  const workspace = useMemo(() => {
    if (!workspaces.length) return null;
    return (
      workspaces.find((w) => w.id === selected) ??
      workspaces.find((w) => w.id === me.data?.preferences?.defaultWorkspaceId) ??
      workspaces.find((w) => w.type === 'personal') ??
      workspaces[0]
    );
  }, [workspaces, selected, me.data]);

  const select = useCallback((id: string) => {
    setSelected(id);
    void SecureStore.setItemAsync(KEY, id).catch(() => undefined);
  }, []);

  const value = useMemo<WorkspaceValue>(
    () => ({
      workspace,
      workspaces,
      loading: !restored || list.isPending,
      canEdit: workspace?.role === 'owner',
      select,
    }),
    [workspace, workspaces, restored, list.isPending, select],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return value;
}

/** For screens that only render once a workspace is chosen. */
export function useWorkspaceId(): string {
  const { workspace } = useWorkspace();
  return workspace?.id ?? '';
}
