import { useQueryClient } from '@tanstack/react-query';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { api } from './api';
import { openNotificationTarget } from './notification-route';
import { useWorkspace } from './workspace';

/** Matches `defaultChannel` in app.json, so pushes shown by the system land here too. */
export const PUSH_CHANNEL_ID = 'reminders';

/**
 * Android only for now. The backend sends through FCM, and on Android the device token is the
 * FCM token; on iOS it is an APNs token, which FCM can't use without the Firebase iOS SDK.
 * Expo Go can't receive remote pushes, so a development or preview build is needed.
 */
export const pushSupported =
  Platform.OS === 'android' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

// A push that arrives while the app is open still shows, like it would in the background.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

type PushData = { notificationId?: string; type?: string; workspaceId?: string; entityId?: string };

/** The backend sends a plain FCM data map, which Expo leaves on the trigger rather than in content.data. */
function pushData(notification: Notifications.Notification): PushData {
  const trigger = notification.request.trigger as { remoteMessage?: { data?: Record<string, string> } } | null;
  return (trigger?.remoteMessage?.data ?? notification.request.content.data ?? {}) as PushData;
}

export async function pushPermission() {
  return Notifications.getPermissionsAsync();
}

/**
 * Registers this phone for pushes while signed in. Render once, inside the signed-in app.
 * Asks for permission on first run; after that it only picks up a permission granted in settings.
 */
export function PushNotifications() {
  const queryClient = useQueryClient();
  const { workspaces, select } = useWorkspace();
  const lastSent = useRef<string | null>(null);

  const send = useCallback(async (token: string) => {
    if (token === lastSent.current) return;
    await api('/notifications/devices/current', { method: 'PUT', body: { token, platform: 'android' } });
    lastSent.current = token;
  }, []);

  const register = useCallback(
    async (ask: boolean) => {
      // The channel must exist before Android 13+ will show the permission prompt.
      await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
        name: 'Reminders and alerts',
        description: 'Bill and payment reminders, budget alerts and savings goals',
        importance: AndroidImportance.HIGH,
      });
      let { status, canAskAgain } = await Notifications.getPermissionsAsync();
      if (status !== 'granted' && ask && canAskAgain) {
        ({ status } = await Notifications.requestPermissionsAsync());
      }
      if (status !== 'granted') return;
      const { data } = await Notifications.getDevicePushTokenAsync();
      await send(String(data));
    },
    [send],
  );

  useEffect(() => {
    if (!pushSupported) return;
    const attempt = (ask: boolean) =>
      register(ask).catch((error) => {
        // No network or no Google Play services: try again next time the app opens.
        if (__DEV__) console.warn('Push registration failed', error);
      });
    void attempt(true);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void attempt(false);
    });
    // FCM can rotate the token at any time; the backend needs the new one.
    const rotation = Notifications.addPushTokenListener(({ data }) => {
      void send(String(data)).catch(() => undefined);
    });
    // Keep the bell badge and inbox current when a push arrives in the foreground.
    const received = Notifications.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });
    return () => {
      appState.remove();
      rotation.remove();
      received.remove();
    };
  }, [register, send, queryClient]);

  // A tapped push, including the one that launched the app.
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!pushSupported || !response) return;
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    // Cleared so it isn't replayed the next time this mounts, after signing in again.
    Notifications.clearLastNotificationResponse();
    const data = pushData(response.notification);
    if (data.notificationId) {
      void api(`/notifications/${data.notificationId}/read`, { method: 'POST' })
        .then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }))
        .catch(() => undefined);
    }
    if (!data.type) return;
    openNotificationTarget(
      { type: data.type, entityId: data.entityId ?? null, workspaceId: data.workspaceId ?? null },
      workspaces,
      select,
    );
  }, [response, workspaces, select, queryClient]);

  return null;
}
