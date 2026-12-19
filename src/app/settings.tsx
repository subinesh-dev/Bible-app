import { router } from 'expo-router';
import { Platform, Text, View } from 'react-native';
import { GroupNote, RowGroup, SettingRow, SubScreen } from '../components/settings-ui';
import { APP_VERSION } from '../lib/app-info';
import { useAuth } from '../lib/Auth';
import { makeStyles, space, useTheme } from '../lib/theme';
import { useVoice } from '../lib/Voice';

export default function Settings() {
  const s = useStyles();
  const { displayName, isGuest, backendReady } = useAuth();
  const { mode, scheme } = useTheme();
  const voice = useVoice();

  return (
    <SubScreen title="Settings">
      <RowGroup>
        <SettingRow
          icon="person-circle-outline"
          label="Account"
          sub={isGuest ? 'Using the app as a guest' : 'Signed in'}
          value={displayName}
          onPress={() => router.push('/account')}
          last
        />
      </RowGroup>
      {!backendReady ? <GroupNote>Sign-in isn’t switched on yet. Everything works as a guest in the meantime.</GroupNote> : null}

      <RowGroup label="Display">
        <SettingRow
          icon={scheme === 'dark' ? 'moon-outline' : 'sunny-outline'}
          label="Appearance"
          value={mode === 'system' ? 'Match phone' : mode === 'light' ? 'Light' : 'Dark'}
          onPress={() => router.push('/appearance')}
          last
        />
      </RowGroup>

      <RowGroup label="Your content">
        <SettingRow
          icon="mic-outline"
          label="Voice recordings"
          value={`${voice.entries.length}`}
          onPress={() => router.push('/journal')}
          last
        />
      </RowGroup>

      <RowGroup label="About this app">
        <SettingRow icon="information-circle-outline" label="About and credits" onPress={() => router.push('/about')} />
        <SettingRow icon="lock-closed-outline" label="Privacy and your data" onPress={() => router.push('/privacy')} last />
      </RowGroup>

      <View style={s.footer}>
        <Text style={s.footText}>Bible in One Year</Text>
        <Text style={s.footText}>
          Version {APP_VERSION} · {Platform.OS === 'ios' ? 'iOS' : Platform.OS === 'android' ? 'Android' : 'Web'}
        </Text>
        <Text style={s.footText}>World English Bible · public domain</Text>
      </View>
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  footer: { alignItems: 'center', marginTop: space.xl * 1.5, gap: 2 },
  footText: { color: colors.faint, fontSize: 12 },
}));
