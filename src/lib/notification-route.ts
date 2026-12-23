import { router } from 'expo-router';
import type { AppNotification } from './types';

type Target = Pick<AppNotification, 'type' | 'entityId' | 'workspaceId'>;

/**
 * Opens the screen a notification is about, from the inbox or from a tapped push.
 * Switches to the notification's workspace first, when the user still has it.
 */
export function openNotificationTarget(n: Target, workspaces: { id: string }[], select: (id: string) => void) {
  if (!n.entityId) return;
  if (n.workspaceId && workspaces.some((w) => w.id === n.workspaceId)) select(n.workspaceId);
  const id = n.entityId;
  if (n.type === 'budget_alert') router.push({ pathname: '/budgets/[id]', params: { id } });
  else if (n.type === 'goal_completed') router.push({ pathname: '/goals/[id]', params: { id } });
  else if (n.type === 'payment_reminder') router.push({ pathname: '/income/[id]', params: { id } });
  else if (n.type === 'bill_reminder') router.push({ pathname: '/plan', params: { tab: 'bills' } });
}
