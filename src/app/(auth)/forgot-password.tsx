import { useRouter } from 'expo-router';
import { useState } from 'react';
import { AuthHeader } from '../../components/brand';
import { Button, ErrorBanner, Field, Screen, Stack } from '../../components/ui';
import { api } from '../../lib/api';
import { space } from '../../lib/theme';

export default function ForgotPassword() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit() {
    setError(null);
    const normalized = email.trim().toLowerCase();
    if (!normalized) return setError(new Error('Enter your email.'));
    setBusy(true);
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email: normalized } });
      router.push({ pathname: '/reset-password', params: { email: normalized } });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Stack gap={space.lg}>
        <AuthHeader illustration="mail" title="Reset your password" subtitle="We'll email you a 6-digit code to set a new one." />
        <ErrorBanner error={error} />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="you@example.com"
          onSubmitEditing={submit}
        />
        <Button title="Send code" onPress={submit} loading={busy} />
      </Stack>
    </Screen>
  );
}
