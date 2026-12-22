import { useRouter } from 'expo-router';
import { useState } from 'react';
import { AuthHeader } from '../../components/brand';
import { Button, ErrorBanner, Field, Screen, Stack, Txt } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { useSession } from '../../lib/session';
import { space } from '../../lib/theme';

export default function SignUp() {
  const router = useRouter();
  const { setPending } = useSession();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const nameError = fullName && fullName.trim().length < 2 ? 'Enter your full name' : undefined;
  const passwordError = password && password.length < 8 ? 'Use at least 8 characters' : undefined;

  async function submit() {
    setError(null);
    const normalized = email.trim().toLowerCase();
    if (fullName.trim().length < 2 || !normalized || password.length < 8) {
      setError(new Error('Fill in your name, email and a password of at least 8 characters.'));
      return;
    }
    setBusy(true);
    try {
      await api('/auth/sign-up', {
        method: 'POST',
        body: { fullName: fullName.trim(), email: normalized, password },
      });
      setPending({ email: normalized, password });
      router.push('/verify');
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (name: string) => (error instanceof ApiError ? error.field(name) : undefined);

  return (
    <Screen>
      <Stack gap={space.lg}>
        <AuthHeader illustration="welcome" title="Create your account" subtitle="Track, plan and understand your money, personal and business kept apart." />
        <ErrorBanner error={error} />
        <Field label="Full name" value={fullName} onChangeText={setFullName} autoComplete="name" textContentType="name" placeholder="Ada Obi" error={nameError ?? fieldError('fullName')} />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="username"
          keyboardType="email-address"
          textContentType="username"
          placeholder="you@example.com"
          error={fieldError('email')}
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          passwordRules="minlength: 8;"
          placeholder="At least 8 characters"
          error={passwordError ?? fieldError('password')}
        />
        <Button title="Create account" onPress={submit} loading={busy} />
        <Txt variant="caption" faint align="center">
          We’ll email you a 6-digit code to confirm your address.
        </Txt>
      </Stack>
    </Screen>
  );
}
