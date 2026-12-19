import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AuthField, looksLikeEmail } from '../components/AuthField';
import { Display, PillButton, SubScreen } from '../components/settings-ui';
import { Status } from '../components/ui';
import { useAuth } from '../lib/Auth';
import { makeStyles, space } from '../lib/theme';

export default function SignInEmail() {
  const s = useStyles();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const canSubmit = looksLikeEmail(email) && password.length >= 8;

  const submit = async () => {
    setTouched(true);
    if (!canSubmit) return;
    setBusy(true);
    setNote(await signIn(email.trim(), password));
    setBusy(false);
  };

  return (
    <SubScreen title="Sign in">
      <Display title="Welcome back" sub="Sign in with the email you used before." />

      <AuthField
        label="Email"
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          setNote('');
        }}
        placeholder="name@example.com"
        keyboardType="email-address"
        autoComplete="email"
        problem={touched && !looksLikeEmail(email) ? 'Enter an email address like name@example.com.' : ''}
        autoFocus
      />
      <AuthField
        label="Password"
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          setNote('');
        }}
        placeholder="At least 8 characters"
        secure
        autoComplete="password"
        problem={touched && password.length < 8 ? 'Passwords are at least 8 characters.' : ''}
      />

      <Pressable
        onPress={() => setNote('Password resets arrive together with accounts.')}
        accessibilityRole="button"
        style={s.forgot}
      >
        <Text style={s.forgotText}>Forgot your password?</Text>
      </Pressable>

      <PillButton title="Sign in" variant="gold" onPress={submit} busy={busy} />
      <Status text={note} />

      <View style={s.footer}>
        <Text style={s.footText}>New here? </Text>
        <Text style={s.link} accessibilityRole="link" onPress={() => router.replace('/sign-up')}>
          Create an account
        </Text>
      </View>
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  forgot: { alignSelf: 'flex-start', paddingVertical: space.md },
  forgotText: { color: colors.gold, fontSize: 13, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: space.xl },
  footText: { color: colors.muted, fontSize: 14 },
  link: { color: colors.gold, fontSize: 14, fontWeight: '700' },
}));
