import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import { AuthHeader } from '../../components/brand';
import { Button, ErrorBanner, Field, Row, Screen, Stack, Txt } from '../../components/ui';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import { space, useColors } from '../../lib/theme';

export default function Verify() {
  const c = useColors();
  const router = useRouter();
  const { pending, verifyEmail } = useSession();
  const [email, setEmail] = useState(pending?.email ?? '');
  const [password, setPassword] = useState(pending?.password ?? '');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(60);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function submit(value = code) {
    setError(null);
    if (!/^\d{6}$/.test(value)) {
      setError(new Error('Enter the 6-digit code from the email.'));
      return;
    }
    if (!email || !password) {
      setError(new Error('Enter your email and password too.'));
      return;
    }
    setBusy(true);
    try {
      await verifyEmail(email.trim().toLowerCase(), password, value);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError(null);
    try {
      await api('/auth/resend-verification', { method: 'POST', body: { email: email.trim().toLowerCase() } });
      setNotice('A new code is on its way. Only the newest code works.');
      setCooldown(60);
    } catch (e) {
      setError(e);
    }
  }

  return (
    <Screen>
      <Stack gap={space.lg}>
        <AuthHeader
          illustration="mail"
          title="Check your email"
          subtitle={pending ? `We sent a 6-digit code to ${pending.email}. It works for 15 minutes.` : 'Enter the 6-digit code we emailed you.'}
        />
        <ErrorBanner error={error} />
        {notice ? (
          <Txt variant="caption" color={c.primary}>
            {notice}
          </Txt>
        ) : null}
        {!pending ? (
          <>
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
          </>
        ) : null}
        <Field
          label="Code"
          value={code}
          onChangeText={(t) => {
            const digits = t.replace(/\D/g, '').slice(0, 6);
            setCode(digits);
            if (digits.length === 6 && pending) void submit(digits);
          }}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          placeholder="000000"
          maxLength={6}
          style={{ letterSpacing: 8, fontSize: 22 }}
        />
        <Button title="Verify and continue" onPress={() => submit()} loading={busy} />
        <Row justify="center" gap={6}>
          <Txt muted>Didn’t get it?</Txt>
          <Pressable onPress={resend} disabled={cooldown > 0 || !email} hitSlop={8}>
            <Txt variant="label" color={cooldown > 0 ? c.textFaint : c.primary}>
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send a new code'}
            </Txt>
          </Pressable>
        </Row>
        <Pressable onPress={() => router.replace('/sign-in')} hitSlop={8} style={{ alignSelf: 'center' }}>
          <Txt variant="label" muted>
            Back to sign in
          </Txt>
        </Pressable>
      </Stack>
    </Screen>
  );
}
