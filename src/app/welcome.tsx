import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PillButton, Tick } from '../components/settings-ui';
import { useApp } from '../lib/AppState';
import { useAuth } from '../lib/Auth';
import { makeStyles, serif, space, useTheme } from '../lib/theme';

/** First run: start reading straight away, or sign in first. */
export default function Welcome() {
  const { colors } = useTheme();
  const s = useStyles();
  const { continueAsGuest } = useAuth();
  const { goTo } = useApp();

  const asGuest = async () => {
    await continueAsGuest();
    goTo(0);
    router.replace('/');
  };

  return (
    <SafeAreaView style={s.screen} edges={['top', 'left', 'right', 'bottom']}>
      <View style={s.top}>
        <View style={s.mark}>
          <Ionicons name="book" size={34} color={colors.gold} />
        </View>
        <Text style={s.tag}>Scripture &amp; reflection</Text>
        <Text style={s.title} accessibilityRole="header">
          Bible in One Year
        </Text>
        <Text style={s.sub}>Read or listen to the whole Bible in 365 days, and keep your reflections beside it.</Text>
      </View>

      <View style={s.ticks}>
        <Tick>The whole Bible is already inside the app, so it works with no connection.</Tick>
        <Tick>Your readings, notes and recordings stay on this device.</Tick>
        <Tick>No account needed to start, and nothing is lost if you make one later.</Tick>
      </View>

      <View style={s.actions}>
        <PillButton title="Start reading as a guest" icon="arrow-forward" variant="gold" onPress={asGuest} />
        <PillButton title="Sign in or create an account" onPress={() => router.push('/sign-in')} />
        <Text style={s.foot}>As a guest everything is kept on this phone. An account lets you carry it to another device.</Text>
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.lg },
  top: { marginTop: space.xl * 2, alignItems: 'flex-start' },
  mark: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.lg,
  },
  tag: { color: colors.gold, letterSpacing: 1.8, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  title: { color: colors.text, fontFamily: serif, fontSize: 36, lineHeight: 44, marginTop: space.xs },
  sub: { color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: space.sm },
  ticks: { marginTop: space.xl },
  actions: { marginTop: 'auto', paddingBottom: space.lg },
  foot: { color: colors.faint, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: space.md },
}));
