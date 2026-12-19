import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Display, PillButton, SubScreen } from '../components/settings-ui';
import { Status } from '../components/ui';
import { REPO_URL } from '../lib/app-info';
import { Provider, useAuth } from '../lib/Auth';
import { makeStyles, space } from '../lib/theme';

/** How to sign in. The provider buttons wait on the backend; email has its own form. */
export default function SignIn() {
  const s = useStyles();
  const { signInWith, backendReady } = useAuth();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<Provider | null>(null);

  const use = async (provider: Provider) => {
    setBusy(provider);
    setNote(await signInWith(provider));
    setBusy(null);
  };

  return (
    <SubScreen title="Sign in">
      <Display title="Welcome back" sub="Sign in to carry your plan and reflections to another device." />

      {!backendReady ? (
        <View style={s.banner}>
          <Text style={s.bannerText}>
            Accounts aren’t connected yet, so these buttons won’t sign you in. Everything still works as a guest.
          </Text>
        </View>
      ) : null}

      <View style={s.actions}>
        <PillButton title="Continue with Google" icon="logo-google" onPress={() => use('google')} busy={busy === 'google'} />
        <PillButton title="Continue with Apple" icon="logo-apple" onPress={() => use('apple')} busy={busy === 'apple'} />
        <PillButton title="Continue with email" icon="mail-outline" variant="gold" onPress={() => router.push('/sign-in-email')} />
      </View>

      <Status text={note} />

      <View style={s.footer}>
        <Text style={s.footText}>New here? </Text>
        <Text style={s.link} accessibilityRole="link" onPress={() => router.push('/sign-up')}>
          Create an account
        </Text>
      </View>

      <Text style={s.legal}>
        By continuing you agree to our{' '}
        <Text style={s.link} accessibilityRole="link" onPress={() => router.push('/privacy')}>
          privacy policy
        </Text>
        . Questions?{' '}
        <Text style={s.link} accessibilityRole="link" onPress={() => Linking.openURL(REPO_URL)}>
          Project page
        </Text>
        .
      </Text>
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  banner: {
    marginTop: space.md,
    padding: space.md,
    borderRadius: 12,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bannerText: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  actions: { marginTop: space.sm },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: space.xl },
  footText: { color: colors.muted, fontSize: 14 },
  link: { color: colors.gold, fontSize: 14, fontWeight: '700' },
  legal: { color: colors.faint, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: space.lg },
}));
