import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatDate } from '../lib/bible';
import { confirmDestructive, playableUri, shareRecording } from '../lib/platform';
import { colors, radius, space } from '../lib/theme';
import { useVoice, VoiceEntry } from '../lib/Voice';
import { seededLevels, Waveform } from './Waveform';

export const hms = (ms?: number) => {
  if (ms == null || !isFinite(ms)) return '--:--';
  const t = Math.max(0, Math.round(ms / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(t / 3600))}:${p(Math.floor((t % 3600) / 60))}:${p(t % 60)}`;
};

const clockTime = (ms?: number) => {
  if (!ms) return '';
  const d = new Date(ms);
  const h = d.getHours();
  return ` | ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

const titleOf = (e: VoiceEntry) => (e.kind === 'Prayer' ? 'Prayer' : e.ref);

function PlayCircle({ playing, onPress, label }: { playing: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={({ pressed }) => [s.play, playing && s.playOn, pressed && { opacity: 0.8 }]}>
      <Ionicons name={playing ? 'pause' : 'play'} size={18} color={playing ? colors.onGold : colors.gold} style={!playing && { marginLeft: 2 }} />
    </Pressable>
  );
}

function Header({ entry, playing, onPlay, onToggle, duration }: { entry: VoiceEntry; playing: boolean; onPlay: () => void; onToggle: () => void; duration?: number }) {
  return (
    <View style={s.head}>
      <PlayCircle playing={playing} onPress={onPlay} label={`${playing ? 'Pause' : 'Play'} ${titleOf(entry)}`} />
      <Pressable onPress={onToggle} accessibilityRole="button" style={s.headText}>
        <Text style={s.title} numberOfLines={1}>
          {titleOf(entry)}
        </Text>
        <Text style={s.meta} numberOfLines={1}>
          {formatDate(entry.date)}
          {clockTime(entry.createdAt)}
          {entry.id == null ? ' · unsaved' : ''}
        </Text>
      </Pressable>
      {duration ?? entry.durationMs ? <Text style={s.duration}>{hms(duration ?? entry.durationMs)}</Text> : null}
    </View>
  );
}

/** Finds a uri the player can load (on the website, recordings come out of browser storage first). */
function OpenItem(props: { entry: VoiceEntry; autoPlay: boolean; onClose: () => void }) {
  const [src, setSrc] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let live = true;
    playableUri(props.entry.uri).then((u) => live && setSrc(u), () => live && setMissing(true));
    return () => {
      live = false;
    };
  }, [props.entry.uri]);
  if (!src)
    return (
      <View style={[s.card, s.cardOpen]}>
        <Header entry={props.entry} playing={false} onPlay={() => {}} onToggle={props.onClose} />
        <Text style={s.note}>{missing ? 'This recording’s audio could not be found on this device.' : 'Loading…'}</Text>
      </View>
    );
  return <OpenPlayer {...props} src={src} />;
}

function OpenPlayer({ entry, autoPlay, onClose, src }: { entry: VoiceEntry; autoPlay: boolean; onClose: () => void; src: string }) {
  const { saveText, deleteEntry } = useVoice();
  const player = useAudioPlayer(src);
  const st = useAudioPlayerStatus(player);
  const levels = useMemo(() => seededLevels(entry.id ?? entry.uri, 44), [entry.id, entry.uri]);
  const [original, setOriginal] = useState(entry.original);
  const [revised, setRevised] = useState(entry.revised);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (autoPlay) player.play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = () => {
    if (st.playing) player.pause();
    else {
      if (st.didJustFinish || (st.duration > 0 && st.currentTime >= st.duration - 0.2)) player.seekTo(0);
      player.play();
    }
  };

  const share = async () => {
    try {
      setNote(await shareRecording(entry.uri));
    } catch {
      setNote('Could not open the share sheet.');
    }
  };

  const remove = async () => {
    if (await confirmDestructive('Delete this recording?', 'The audio and its text will be removed from this device. This cannot be undone.')) deleteEntry(entry);
  };

  const save = async () => {
    if (entry.id == null) return setNote('Share this unsaved recording first; app storage was unavailable.');
    setNote((await saveText(entry, original, revised)) ? 'Saved. The original audio was not changed.' : 'Could not save the text. Copy it before closing.');
  };

  const total = st.duration ? st.duration * 1000 : entry.durationMs;
  const progress = st.duration ? st.currentTime / st.duration : 0;

  return (
    <View style={[s.card, s.cardOpen]}>
      <Header entry={entry} playing={st.playing} onPlay={toggle} onToggle={onClose} duration={total} />

      <View style={s.waveBox}>
        <Waveform levels={levels} height={64} progress={progress} />
      </View>

      <View style={s.tools}>
        <Pressable onPress={remove} accessibilityRole="button" accessibilityLabel="Delete recording" style={[s.tool, s.toolDanger]}>
          <Ionicons name="trash-outline" size={18} color={colors.danger} />
        </Pressable>
        <Pressable onPress={share} accessibilityRole="button" accessibilityLabel="Share or save the original recording" style={[s.tool, s.toolShare]}>
          <Ionicons name="share-social-outline" size={18} color={colors.success} />
        </Pressable>
        <Text style={s.elapsed}>
          {hms(st.currentTime * 1000)} / {hms(total)}
        </Text>
      </View>

      <View style={s.notes}>
        {entry.cross ? <Text style={s.cross}>Related passages: {entry.cross}</Text> : null}
        <Text style={s.fieldLabel}>Transcript for review</Text>
        <TextInput
          value={original}
          onChangeText={setOriginal}
          multiline
          placeholder="Optional: type or dictate a transcript after listening."
          placeholderTextColor={colors.faint}
          style={s.input}
          accessibilityLabel="Transcript for review"
        />
        <Text style={s.fieldLabel}>Separate revised reflection</Text>
        <TextInput
          value={revised}
          onChangeText={setRevised}
          multiline
          placeholder="Optional: write a separate cleaned-up version."
          placeholderTextColor={colors.faint}
          style={s.input}
          accessibilityLabel="Separate revised reflection"
        />
        <Pressable onPress={save} accessibilityRole="button" style={({ pressed }) => [s.saveText, pressed && { opacity: 0.8 }]}>
          <Ionicons name="save-outline" size={16} color={colors.text} />
          <Text style={s.saveTextLabel}>Save text</Text>
        </Pressable>
        {note ? <Text style={s.note}>{note}</Text> : null}
      </View>
    </View>
  );
}

/** One recording in the list. Only one is open (and so loaded into a player) at a time. */
export function RecordingItem({
  entry,
  open,
  autoPlay,
  onOpen,
  onClose,
}: {
  entry: VoiceEntry;
  open: boolean;
  autoPlay: boolean;
  onOpen: (play: boolean) => void;
  onClose: () => void;
}) {
  if (open) return <OpenItem entry={entry} autoPlay={autoPlay} onClose={onClose} />;
  return (
    <View style={s.card}>
      <Header entry={entry} playing={false} onPlay={() => onOpen(true)} onToggle={() => onOpen(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    marginBottom: space.sm,
  },
  cardOpen: { borderColor: colors.gold, backgroundColor: colors.cardRaised },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  headText: { flex: 1 },
  play: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.inputBg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  title: { color: colors.text, fontSize: 15, fontWeight: '700' },
  meta: { color: colors.faint, fontSize: 12, marginTop: 2 },
  duration: { color: colors.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
  waveBox: { marginTop: space.md, paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: colors.inputBg, alignItems: 'center' },
  tools: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md },
  tool: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  toolDanger: { backgroundColor: 'rgba(255,155,143,0.14)' },
  toolShare: { backgroundColor: 'rgba(159,220,174,0.14)' },
  elapsed: { marginLeft: 'auto', color: colors.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
  notes: { marginTop: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border },
  cross: { color: colors.muted, fontSize: 13, marginBottom: space.sm },
  fieldLabel: { color: colors.muted, fontSize: 13, marginBottom: 6 },
  input: {
    minHeight: 72,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.sm,
    backgroundColor: colors.inputBg,
    color: colors.text,
    fontSize: 15,
    padding: 10,
    textAlignVertical: 'top',
    marginBottom: space.md,
  },
  saveText: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.inputBorder,
  },
  saveTextLabel: { color: colors.text, fontSize: 14 },
  note: { color: colors.muted, fontSize: 13, marginTop: space.sm },
});
