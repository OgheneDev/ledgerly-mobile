import * as Device from 'expo-device';
import * as SecureStore from 'expo-secure-store';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, setApiToken, setUnauthorizedHandler } from './api';

const TOKEN_KEY = 'ledgerly.session';

type Credentials = { email: string; password: string };

type SessionValue = {
  ready: boolean;
  signedIn: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  verifyEmail: (email: string, password: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Kept in memory only, so the code screen doesn't have to ask for the password again. */
  pending: Credentials | null;
  setPending: (value: Credentials | null) => void;
};

const SessionContext = createContext<SessionValue | null>(null);

export const deviceName = () =>
  (Device.deviceName ?? Device.modelName ?? 'Ledgerly app').slice(0, 100);

type TokenResponse = { token: string; expiresAt: string };

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [pending, setPending] = useState<Credentials | null>(null);
  const signingOut = useRef(false);

  const store = useCallback(async (value: string | null) => {
    setApiToken(value);
    setToken(value);
    if (value) {
      // Keychain on iOS, Keystore-backed storage on Android.
      await SecureStore.setItemAsync(TOKEN_KEY, value, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      });
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
  }, []);

  const forget = useCallback(async () => {
    await store(null);
    queryClient.clear();
  }, [queryClient, store]);

  useEffect(() => {
    let alive = true;
    SecureStore.getItemAsync(TOKEN_KEY)
      .then((saved) => {
        if (!alive) return;
        setApiToken(saved);
        setToken(saved);
      })
      .catch(() => undefined)
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    // The API has no refresh call: a 401 means the session is over.
    setUnauthorizedHandler(() => {
      void forget();
    });
    return () => setUnauthorizedHandler(null);
  }, [forget]);

  const value = useMemo<SessionValue>(
    () => ({
      ready,
      signedIn: !!token,
      pending,
      setPending,
      async signIn(email, password) {
        const result = await api<TokenResponse>('/auth/login', {
          method: 'POST',
          body: { email, password, deviceName: deviceName() },
        });
        queryClient.clear();
        setPending(null);
        await store(result.token);
      },
      async verifyEmail(email, password, code) {
        const result = await api<TokenResponse>('/auth/verify-email', {
          method: 'POST',
          body: { email, password, code, deviceName: deviceName() },
        });
        queryClient.clear();
        setPending(null);
        await store(result.token);
      },
      async signOut() {
        if (signingOut.current) return;
        signingOut.current = true;
        try {
          await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
        } finally {
          await forget();
          signingOut.current = false;
        }
      },
    }),
    [ready, token, pending, queryClient, store, forget],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
