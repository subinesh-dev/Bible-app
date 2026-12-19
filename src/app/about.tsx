import { Linking, Text, View } from 'react-native';
import { Display, RowGroup, SettingRow, SubScreen } from '../components/settings-ui';
import { makeStyles, space } from '../lib/theme';
import { APP_VERSION, BIBLE_EDITION, CHAPTER_COUNT, REPO_URL } from '../lib/app-info';

export default function About() {
  const s = useStyles();
  return (
    <SubScreen title="About">
      <Display title="Bible in One Year" sub="Read or listen to the whole Bible in 365 days, and keep your reflections beside it." />

      <Text style={s.para}>
        The plan runs from Genesis to Revelation over 365 days. Each day gives you a few chapters to read on the Read tab or hear
        read aloud by your phone. The Journal keeps what you want to say about them, spoken or written, and the Prayer tab reads
        prayers from Scripture aloud.
      </Text>

      <RowGroup label="Version">
        <SettingRow label="App version" value={APP_VERSION} />
        <SettingRow label="Bible text" value={BIBLE_EDITION} />
        <SettingRow label="Chapters included" value={CHAPTER_COUNT} last />
      </RowGroup>

      <RowGroup label="Credits">
        <SettingRow
          label="World English Bible"
          sub="Public domain, no permission needed"
          onPress={() => Linking.openURL('https://worldenglish.bible/')}
        />
        <SettingRow
          label="Bible Gateway"
          sub="Where the NKJV button opens"
          onPress={() => Linking.openURL('https://www.biblegateway.com/')}
        />
        <SettingRow
          label="Source code"
          sub="github.com/subinesh-dev/Bible-app"
          onPress={() => Linking.openURL(REPO_URL)}
          last
        />
      </RowGroup>

      <View style={s.note}>
        <Text style={s.noteText}>
          The Bible text in this app is the World English Bible, which is in the public domain. Reading it aloud uses your phone’s
          own voice, so no audio is downloaded or streamed.
        </Text>
      </View>
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  para: { color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: space.sm },
  note: { marginTop: space.xl },
  noteText: { color: colors.faint, fontSize: 12, lineHeight: 18 },
}));
