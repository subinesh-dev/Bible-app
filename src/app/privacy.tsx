import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Display, GroupNote, RowGroup, SettingRow, SubScreen } from '../components/settings-ui';
import { makeStyles, space } from '../lib/theme';

function Section({ title, children }: { title: string; children: string }) {
  const s = useStyles();
  return (
    <View style={s.section}>
      <Text style={s.heading}>{title}</Text>
      <Text style={s.para}>{children}</Text>
    </View>
  );
}

export default function Privacy() {
  return (
    <SubScreen title="Privacy">
      <Display title="Your words stay yours" sub="What this app keeps, where it keeps it, and how to remove it." />

      <RowGroup label="What is stored on this device">
        <SettingRow label="Reading progress" value="This device" />
        <SettingRow label="Typed reflections" value="This device" />
        <SettingRow label="Voice recordings" value="This device" />
        <SettingRow label="Transcripts you write" value="This device" last />
      </RowGroup>
      <GroupNote>Uninstalling the app removes all of it. Share a recording to keep a copy elsewhere first.</GroupNote>

      <Section title="Nothing is uploaded">
        The whole Bible ships inside the app and your phone’s own voice reads it aloud, so the app needs no connection to work.
        Your recordings and notes are never sent anywhere, and there is no analytics or advertising in the app.
      </Section>

      <Section title="The one time the internet is used">
        Tapping the NKJV button opens Bible Gateway in your browser, because that translation is not public domain and cannot be
        included in the app. That is an ordinary web page visit, and only the chapter you tapped is part of the address.
      </Section>

      <Section title="No transcription or AI">
        Recordings are kept exactly as you made them. The app does not transcribe them, summarise them, or send them to any
        service. If you want a transcript, you type it yourself, and it is saved beside the recording.
      </Section>

      <Section title="Accounts">
        You can use everything without an account. If you create one later, only your name and email are stored, so you can reach
        your plan from another device. Your recordings stay on this phone unless you choose to turn on syncing.
      </Section>

      <Section title="Permissions">
        The microphone is used only while you are recording, and only after you allow it. The app asks for nothing else.
      </Section>

      <RowGroup label="Remove your data">
        <SettingRow
          icon="trash-outline"
          label="Delete everything on this device"
          tone="danger"
          onPress={() => router.push('/account')}
          last
        />
      </RowGroup>
    </SubScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  section: { marginTop: space.xl },
  heading: { color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: space.xs },
  para: { color: colors.muted, fontSize: 14, lineHeight: 22 },
}));
