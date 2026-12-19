import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { AuthField, looksLikeEmail } from '../components/AuthField';
import { Display, PillButton, SubScreen, Tick } from '../components/settings-ui';
import { Status } from '../components/ui';
import { useAuth } from '../lib/Auth';
import { makeStyles, space } from '../lib/theme';

export default function SignUp() {
  const s = useStyles();
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const canSubmit = name.trim().length >= 2 && looksLikeEmail(email) && password.length >= 8;

  const submit = async () => {
    setTouched(true);
    if (!canSubmit) return;
    setBusy(true);
    setNote(await signUp(name.trim(), email.trim(), password));
    setBusy(false);
  };

  return (
    <SubScreen title="Create account">
      <Display title="Let’s set you up" sub="An account keeps your plan and reflections if you change phone." />

      <View style={s.ticks}>
        <Tick>Carry your reading day and reflections to another device.</Tick>
        <Tick>Get them back if this phone is lost or reset.</Tick>
        <Tick>Everything you have saved as a guest comes with you.</Tick>
      </View>

      <AuthField
        label="Name"
        value={name}
        onChangeText={(v) => {
          setName(v);
          setNote('');
        }}
        placeholder="What should we call you?"
        autoComplete="name"
        problem={touched && name.trim().length < 2 ? 'Enter a name of at least two letters.' : ''}
      />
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
        autoComplete="new-password"
        problem={touched && password.length < 8 ? 'Choose a password of at least 8 characters.' : ''}
      />

      <PillButton title="Create account" variant="gold" onPress={submit} busy={busy} />
      <Status text={note} />

      <View style={s.footer}>
        <Text style={s.footText}>Already have one? </Text>
        <Text style={s.link} accessibilityRole="link" onPress={() => router.replace('/sign-in-email')}>
          Sign in
        </Text>
      </View>

      <Text style={s.legal}>
        We only store your name and email. Your recordings and notes stay on this device unless you turn on syncing.
      </Text>
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  ticks: { marginTop: space.md },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: space.xl },
  footText: { color: colors.muted, fontSize: 14 },
  link: { color: colors.gold, fontSize: 14, fontWeight: '700' },
  legal: { color: colors.faint, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: space.lg },
}));
