import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { AuthHeader } from '../../components/brand';
import { Button, ErrorBanner, Field, Screen, Stack } from '../../components/ui';
import { api } from '../../lib/api';
import { space } from '../../lib/theme';

export default function ResetPassword() {
  const router = useRouter();
  const { email: initialEmail = '' } = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit() {
    setError(null);
    if (!/^\d{6}$/.test(code)) return setError(new Error('Enter the 6-digit code from the email.'));
    if (password.length < 8) return setError(new Error('Use at least 8 characters for the new password.'));
    setBusy(true);
    try {
      await api('/auth/reset-password', {
        method: 'POST',
        body: { email: email.trim().toLowerCase(), code, password },
      });
      Alert.alert('Password changed', 'Sign in with your new password. Other devices have been signed out.');
      router.dismissTo('/sign-in');
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Stack gap={space.lg}>
        <AuthHeader illustration="mail" title="Choose a new password" subtitle="Enter the code we emailed you. It works for 15 minutes." />
        <ErrorBanner error={error} />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="username"
          textContentType="username"
        />
        <Field
          label="Code"
          value={code}
          onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          placeholder="000000"
        />
        <Field
          label="New password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          passwordRules="minlength: 8;"
          placeholder="At least 8 characters"
        />
        <Button title="Set new password" onPress={submit} loading={busy} />
      </Stack>
    </Screen>
  );
}
