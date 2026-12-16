import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { hms, RecordingItem } from '../components/RecordingItem';
import { Body, Button, Collapsible, Field, Row, Screen, Status } from '../components/ui';
import { Waveform } from '../components/Waveform';
import { dayChapters, useApp } from '../lib/AppState';
import { formatDate, label } from '../lib/bible';
import { colors, radius, serif, space } from '../lib/theme';
import { confirmDestructive, exportText } from '../lib/platform';
import { useVoice, VoiceEntry } from '../lib/Voice';

const BARS = 46;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthOf = (iso: string) => {
  const [y, m] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};

/** Gold disc with soft halos; the halos breathe while recording. */
function MicDisc({ recording, paused, disabled, onPress }: { recording: boolean; paused: boolean; disabled: boolean; onPress: () => void }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!recording || paused) {
      pulse.stopAnimation();
      Animated.timing(pulse, { toValue: 0, duration: 300, useNativeDriver: true }).start();
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [recording, paused, pulse]);

  const outer = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  return (
    <View style={s.discStage}>
      <Animated.View style={[s.halo, s.haloOuter, { transform: [{ scale: outer }] }]} />
      <View style={[s.halo, s.haloInner]} />
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={recording ? 'Stop and save' : 'Speak a thought'}
        style={({ pressed }) => [s.disc, recording && s.discOn, pressed && { transform: [{ scale: 0.96 }] }, disabled && { opacity: 0.4 }]}
      >
        <Ionicons name={recording ? 'stop' : 'mic-outline'} size={recording ? 34 : 46} color={recording ? colors.text : colors.onGold} />
      </Pressable>
    </View>
  );
}

function ControlBar({
  recording,
  paused,
  disabled,
  onDiscard,
  onMain,
  onSave,
}: {
  recording: boolean;
  paused: boolean;
  disabled: boolean;
  onDiscard: () => void;
  onMain: () => void;
  onSave: () => void;
}) {
  return (
    <View style={s.controls}>
      <Pressable onPress={onDiscard} disabled={!recording} accessibilityRole="button" accessibilityLabel="Discard recording" style={[s.ctrlSide, !recording && { opacity: 0.3 }]}>
        <Ionicons name="close" size={22} color={colors.danger} />
      </Pressable>
      <Pressable
        onPress={onMain}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={!recording ? 'Start recording' : paused ? 'Resume recording' : 'Pause recording'}
        style={({ pressed }) => [s.ctrlMain, pressed && { transform: [{ scale: 0.95 }] }, disabled && { opacity: 0.4 }]}
      >
        <Ionicons name={!recording ? 'mic' : paused ? 'play' : 'pause'} size={26} color={colors.onGold} style={recording && paused && { marginLeft: 3 }} />
      </Pressable>
      <Pressable onPress={onSave} disabled={!recording} accessibilityRole="button" accessibilityLabel="Stop and save" style={[s.ctrlSide, !recording && { opacity: 0.3 }]}>
        <Ionicons name="checkmark" size={24} color={colors.success} />
      </Pressable>
    </View>
  );
}

export default function Journal() {
  const { day, spoken, notes, addNote, deleteNote } = useApp();
  const voice = useVoice();
  const [ref, setRef] = useState('');
  const [links, setLinks] = useState('');
  const [editPassage, setEditPassage] = useState(false);
  const [typing, setTyping] = useState(false);
  const [note, setNote] = useState('');
  const [receipt, setReceipt] = useState('');
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState('');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const [levels, setLevels] = useState<number[]>([]);

  const dayRef = dayChapters(day).map(label).join(', ');
  const passage = ref.trim() || (spoken ? label(spoken) : dayRef);
  const recording = voice.recordingKind === 'Thought';
  const otherBusy = voice.busy && !recording;

  // Live input level → scrolling bars.
  useEffect(() => {
    if (!recording || voice.recordingPaused) return;
    const db = voice.metering ?? -60;
    const level = Math.max(0.06, Math.min(1, (db + 60) / 60));
    setLevels((l) => [...l.slice(-(BARS / 2 - 1)), level]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice.durationMillis]);
  useEffect(() => {
    if (recording) setLevels([]);
  }, [recording]);

  const start = () => voice.startRecording('Thought', passage, links.trim());
  const onMain = () => (recording ? voice.togglePauseRecording() : start());

  const saveTyped = async () => {
    const text = note.trim();
    if (!text) return;
    const ok = await addNote({ ref: passage, text });
    setReceipt(ok ? 'Saved on this device.' : 'Saved for this session. Export to keep it.');
    setNote('');
  };

  const exportNotes = async () => {
    if (!notes.length) return setReceipt('No reflections to export yet.');
    try {
      await exportText('Bible Reflections.txt', notes.map((n) => `${n.date} — ${n.ref}\n${n.text}`).join('\n\n'));
    } catch {
      setReceipt('Could not export the notes.');
    }
  };

  const groups = useMemo(() => {
    const key = search.trim().toLowerCase();
    const found = voice.entries.filter((x) => [x.kind, x.ref, x.cross, x.original, x.revised].join(' ').toLowerCase().includes(key));
    const out: { month: string; items: VoiceEntry[] }[] = [];
    for (const e of found) {
      const m = monthOf(e.date);
      const g = out[out.length - 1];
      if (g?.month === m) g.items.push(e);
      else out.push({ month: m, items: [e] });
    }
    return out;
  }, [voice.entries, search]);

  // The bars: recorded history on the left of the playhead, faint placeholders on the right.
  const history = [...Array(Math.max(0, BARS / 2 - levels.length)).fill(0.06), ...levels];
  const bars = [...history, ...Array(BARS / 2).fill(0.12)];

  return (
    <Screen>
      <View style={s.topRow}>
        <View>
          <Text style={s.tag}>YOUR WORDS</Text>
          <Text style={s.title} accessibilityRole="header">
            Voice journal
          </Text>
        </View>
        <Pressable
          onPress={() => setTyping((t) => !t)}
          accessibilityRole="button"
          accessibilityLabel={typing ? 'Close typing' : 'Type instead'}
          style={({ pressed }) => [s.roundBtn, typing && s.roundBtnOn, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name={typing ? 'close' : 'create-outline'} size={20} color={typing ? colors.onGold : colors.text} />
        </Pressable>
      </View>

      {/* Passage this reflection is about */}
      <Pressable onPress={() => setEditPassage((e) => !e)} accessibilityRole="button" style={s.passage}>
        <Ionicons name="book-outline" size={16} color={colors.gold} />
        <Text style={s.passageText} numberOfLines={1}>
          {passage}
          {links.trim() ? `  ·  ${links.trim()}` : ''}
        </Text>
        <Ionicons name={editPassage ? 'chevron-up' : 'pencil'} size={14} color={colors.muted} />
      </Pressable>
      {editPassage ? (
        <View style={s.passageEdit}>
          <Field label="Bible reference" value={ref} onChangeText={setRef} placeholder="e.g. Matthew 26:30–36" />
          <Field label="Related passages" value={links} onChangeText={setLinks} placeholder="e.g. Mark 14:26–32" />
        </View>
      ) : null}

      {typing ? (
        <View style={s.typeCard}>
          <Field label="Your words" value={note} onChangeText={setNote} multiline autoFocus />
          <Row>
            <Button variant="primary" icon="save-outline" title="Save typed reflection" onPress={saveTyped} disabled={!note.trim()} style={{ flexGrow: 1 }} />
            <Button icon="download-outline" title="Export typed notes" onPress={exportNotes} style={{ flexGrow: 1 }} />
          </Row>
          <Status text={receipt} />
        </View>
      ) : (
        <View style={s.recorder}>
          <MicDisc recording={recording} paused={voice.recordingPaused} disabled={otherBusy} onPress={recording ? voice.stopRecording : start} />
          <Text style={s.timer} accessibilityLabel={`Recorded ${hms(recording ? voice.durationMillis : 0)}`}>
            {hms(recording ? voice.durationMillis : 0)}
          </Text>
          <Text style={s.state}>{recording ? (voice.recordingPaused ? 'Paused' : 'Recording') : 'Tap the microphone to speak a thought'}</Text>

          <View style={s.waveBand}>
            <Waveform levels={bars} height={70} progress={0.5} active={recording ? colors.gold : colors.border} muted="rgba(67,84,106,0.5)" />
            <View style={s.playhead} pointerEvents="none">
              <View style={s.playheadDot} />
              <View style={s.playheadLine} />
              <View style={s.playheadDot} />
            </View>
          </View>

          <ControlBar
            recording={recording}
            paused={voice.recordingPaused}
            disabled={otherBusy}
            onDiscard={voice.discardRecording}
            onMain={onMain}
            onSave={voice.stopRecording}
          />
          <Text style={s.status} accessibilityLiveRegion="polite">
            {voice.message.Thought || 'Saved privately on this device. Nothing is sent anywhere.'}
          </Text>
        </View>
      )}

      {/* Recordings */}
      <View style={s.listHead}>
        <Text style={s.listTitle}>Recordings</Text>
        <Text style={s.listCount}>{voice.entries.length}</Text>
        <Pressable
          onPress={() => {
            setSearching((v) => !v);
            if (searching) setSearch('');
          }}
          accessibilityRole="button"
          accessibilityLabel={searching ? 'Close search' : 'Search recordings'}
          style={({ pressed }) => [s.roundBtn, { marginLeft: 'auto' }, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name={searching ? 'close' : 'search'} size={18} color={colors.text} />
        </Pressable>
      </View>
      {searching ? (
        <TextInput
          value={search}
          onChangeText={setSearch}
          autoFocus
          placeholder="Passage or text"
          placeholderTextColor={colors.faint}
          accessibilityLabel="Find voice notes"
          style={s.search}
          returnKeyType="search"
        />
      ) : null}

      {groups.map((g) => (
        <View key={g.month}>
          <Text style={s.month}>{g.month}</Text>
          {g.items.map((e) => {
            const k = e.id ?? e.uri;
            return (
              <RecordingItem
                key={k}
                entry={e}
                open={openKey === k}
                autoPlay={autoPlay}
                onOpen={(play) => {
                  setAutoPlay(play);
                  setOpenKey(k);
                }}
                onClose={() => setOpenKey(null)}
              />
            );
          })}
        </View>
      ))}
      {!groups.length ? (
        <Text style={s.empty}>{voice.entries.length ? 'No voice notes match your search.' : 'No recordings yet. Tap the microphone to record one.'}</Text>
      ) : null}

      {notes.length ? (
        <>
          <View style={s.listHead}>
            <Text style={s.listTitle}>Typed reflections</Text>
            <Text style={s.listCount}>{notes.length}</Text>
          </View>
          {notes
            .slice()
            .reverse()
            .map((n, i) => (
              <Collapsible key={`${n.date}-${i}`} icon="document-text-outline" title={n.ref} subtitle={formatDate(n.date)}>
                <Body>{n.text}</Body>
                <Button
                  icon="trash-outline"
                  title="Delete"
                  variant="danger"
                  style={{ alignSelf: 'flex-end', marginTop: space.sm }}
                  onPress={async () => {
                    if (await confirmDestructive('Delete this reflection?', 'This cannot be undone.')) deleteNote(n);
                  }}
                />
              </Collapsible>
            ))}
        </>
      ) : null}

      <Text style={s.footer}>No automatic transcription, AI editing or NotebookLM upload. Save the original audio you want to keep.</Text>
    </Screen>
  );
}

const DISC = 112;

const s = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  tag: { color: colors.gold, letterSpacing: 1.8, fontSize: 12, fontWeight: '600' },
  title: { color: colors.text, fontFamily: serif, fontSize: 30, lineHeight: 38, marginTop: 4 },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundBtnOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  passage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    alignSelf: 'center',
    maxWidth: '100%',
    marginTop: space.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.goldSoft,
  },
  passageText: { color: colors.gold, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  passageEdit: { marginTop: space.md },
  typeCard: {
    marginTop: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  recorder: { alignItems: 'center', marginTop: space.lg },
  discStage: { width: DISC + 56, height: DISC + 56, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', borderRadius: 999 },
  haloOuter: { width: DISC + 56, height: DISC + 56, backgroundColor: 'rgba(241,209,139,0.08)' },
  haloInner: { width: DISC + 24, height: DISC + 24, backgroundColor: 'rgba(241,209,139,0.16)', borderWidth: 1, borderColor: 'rgba(241,209,139,0.35)' },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  discOn: { backgroundColor: '#c2493d' },
  timer: { color: colors.text, fontSize: 40, fontWeight: '700', letterSpacing: 1, fontVariant: ['tabular-nums'], marginTop: space.sm },
  state: { color: colors.muted, fontSize: 13, marginTop: 2 },
  waveBand: {
    alignSelf: 'stretch',
    marginHorizontal: -space.lg,
    marginTop: space.lg,
    paddingTop: space.lg,
    paddingBottom: 48,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playhead: { position: 'absolute', top: 6, bottom: 38, alignItems: 'center' },
  playheadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.gold },
  playheadLine: { flex: 1, width: 2, backgroundColor: colors.gold },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    marginTop: -28,
    marginHorizontal: space.xl,
    paddingHorizontal: space.md,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ctrlSide: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  ctrlMain: {
    width: 72,
    height: 72,
    borderRadius: 36,
    marginTop: -24,
    backgroundColor: colors.gold,
    borderWidth: 6,
    borderColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  status: { color: colors.muted, fontSize: 13, textAlign: 'center', marginTop: space.md, minHeight: 20 },
  listHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xl, marginBottom: space.sm },
  listTitle: { color: colors.text, fontFamily: serif, fontSize: 22 },
  listCount: {
    color: colors.gold,
    backgroundColor: colors.goldSoft,
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: 'hidden',
  },
  search: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    backgroundColor: colors.inputBg,
    color: colors.text,
    fontSize: 15,
    marginBottom: space.sm,
  },
  month: { color: colors.faint, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', marginTop: space.sm, marginBottom: space.sm },
  empty: { color: colors.muted, textAlign: 'center', marginVertical: space.lg },
  footer: { color: colors.faint, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: space.xl },
});
