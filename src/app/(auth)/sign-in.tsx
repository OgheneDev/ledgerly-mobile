import { useRouter } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { AuthHeader } from '../../components/brand';
import { Button, ErrorBanner, Field, Row, Screen, Stack, Txt } from '../../components/ui';
import { ApiError } from '../../lib/api';
import { useSession } from '../../lib/session';
import { space, useColors } from '../../lib/theme';

export default function SignIn() {
  const c = useColors();
  const router = useRouter();
  const { signIn, setPending } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function submit() {
    setError(null);
    if (!email.trim() || !password) {
      setError(new Error('Enter your email and password.'));
      return;
    }
    setBusy(true);
    try {
      await signIn(email.trim().toLowerCase(), password);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'EMAIL_NOT_VERIFIED') {
        // The API has already sent a fresh code.
        setPending({ email: email.trim().toLowerCase(), password });
        router.push('/verify');
      } else {
        setError(e);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen safeTop>
      <Stack gap={space.lg} style={{ paddingTop: space.xxl }}>
        <AuthHeader illustration="welcome" title="Welcome back" subtitle="Sign in to see where your money stands." />
        <ErrorBanner error={error} />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          placeholder="you@example.com"
          returnKeyType="next"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!show}
          autoComplete="current-password"
          textContentType="password"
          placeholder="Your password"
          onSubmitEditing={submit}
          returnKeyType="go"
          right={
            <Pressable onPress={() => setShow((s) => !s)} hitSlop={10} accessibilityLabel={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={18} color={c.textMuted} /> : <Eye size={18} color={c.textMuted} />}
            </Pressable>
          }
        />
        <Pressable onPress={() => router.push('/forgot-password')} hitSlop={8} style={{ alignSelf: 'flex-end' }}>
          <Txt variant="label" color={c.primary}>
            Forgot password?
          </Txt>
        </Pressable>
        <Button title="Sign in" onPress={submit} loading={busy} />
        <Row justify="center" gap={6} style={{ marginTop: space.md }}>
          <Txt muted>New to Ledgerly?</Txt>
          <Pressable onPress={() => router.push('/sign-up')} hitSlop={8}>
            <Txt variant="label" color={c.primary}>
              Create an account
            </Txt>
          </Pressable>
        </Row>
      </Stack>
    </Screen>
  );
}
