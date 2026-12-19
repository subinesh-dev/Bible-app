import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Display, GroupNote, PillButton, RowGroup, SettingRow, SubScreen, Tick } from '../components/settings-ui';
import { Status } from '../components/ui';
import { dayChapters, useApp } from '../lib/AppState';
import { useAuth } from '../lib/Auth';
import { DAY_COUNT } from '../lib/bible';
import { confirmDestructive } from '../lib/platform';
import { makeStyles, serif, space, useTheme } from '../lib/theme';
import { useVoice } from '../lib/Voice';

const PROVIDER_LABEL = { email: 'Email', google: 'Google', apple: 'Apple' } as const;

function Stat({ value, label }: { value: string; label: string }) {
  const s = useStyles();
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

export default function Account() {
  const { colors } = useTheme();
  const s = useStyles();
  const { user, isGuest, displayName, session, signOut } = useAuth();
  const app = useApp();
  const voice = useVoice();
  const [note, setNote] = useState('');

  // How far through the plan this device has got.
  const chaptersDone = useMemo(() => {
    let n = 0;
    for (let i = 0; i < DAY_COUNT; i++) for (const c of dayChapters(i)) if (app.done(c)) n++;
    return n;
  }, [app]);

  const signOutNow = async () => {
    if (!(await confirmDestructive('Sign out?', 'Your readings, notes and recordings stay on this device.', 'Sign out'))) return;
    await signOut();
    setNote('Signed out. You’re using the app as a guest again.');
  };

  const eraseEverything = async () => {
    const ok = await confirmDestructive(
      'Delete everything on this device?',
      'Reading progress, typed reflections and every voice recording will be removed. This cannot be undone.',
    );
    if (!ok) return;
    for (const e of [...voice.entries]) await voice.deleteEntry(e);
    await app.clearAll();
    setNote('Everything on this device has been deleted.');
  };

  return (
    <SubScreen title="Account">
      {/* Who is using the app */}
      <View style={s.identity}>
        <View style={s.avatar}>
          {user ? (
            <Text style={s.avatarText}>{displayName.trim().charAt(0).toUpperCase()}</Text>
          ) : (
            <Ionicons name="person-outline" size={26} color={colors.gold} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.name} numberOfLines={1}>
            {displayName}
          </Text>
          <Text style={s.sub} numberOfLines={1}>
            {user ? user.email : 'Everything is kept on this phone'}
          </Text>
        </View>
      </View>

      <View style={s.stats}>
        <Stat value={`${app.day + 1}`} label={`of ${DAY_COUNT} days`} />
        <Stat value={`${chaptersDone}`} label="chapters heard" />
        <Stat value={`${voice.entries.length}`} label="recordings" />
        <Stat value={`${app.notes.length}`} label="written notes" />
      </View>

      {isGuest || !user ? (
        <>
          <Display title="Keep it safe" sub="You’re using the app as a guest. An account is only needed to move it elsewhere." />
          <View style={s.ticks}>
            <Tick>Carry your reading day and reflections to another device.</Tick>
            <Tick>Get everything back if this phone is lost or reset.</Tick>
            <Tick>What you’ve already saved as a guest comes with you.</Tick>
          </View>
          <PillButton title="Create an account" variant="gold" onPress={() => router.push('/sign-up')} />
          <PillButton title="Sign in to an existing account" onPress={() => router.push('/sign-in')} />
        </>
      ) : (
        <RowGroup label="Signed in">
          <SettingRow icon="mail-outline" label="Email" value={user.email} />
          <SettingRow icon="key-outline" label="Signed in with" value={PROVIDER_LABEL[user.provider]} />
          <SettingRow icon="log-out-outline" label="Sign out" tone="accent" onPress={signOutNow} last />
        </RowGroup>
      )}

      <RowGroup label="Your data">
        <SettingRow
          icon="trash-outline"
          label="Delete everything on this device"
          sub="Progress, notes and recordings"
          tone="danger"
          onPress={eraseEverything}
          last
        />
      </RowGroup>
      <GroupNote>
        Nothing is uploaded anywhere, so deleting here removes it for good. Share a recording first if you want to keep it.
      </GroupNote>

      <Status text={note} />

      {session ? <Text style={s.since}>Using this device since {new Date(session.since).toLocaleDateString()}.</Text> : null}
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.gold, fontFamily: serif, fontSize: 26 },
  name: { color: colors.text, fontFamily: serif, fontSize: 24 },
  sub: { color: colors.muted, fontSize: 13, marginTop: 2 },

  stats: {
    flexDirection: 'row',
    marginTop: space.lg,
    paddingVertical: space.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: colors.gold, fontFamily: serif, fontSize: 22 },
  statLabel: { color: colors.faint, fontSize: 11, textAlign: 'center', marginTop: 2 },

  ticks: { marginTop: space.sm },
  since: { color: colors.faint, fontSize: 12, textAlign: 'center', marginTop: space.xl },
}));
