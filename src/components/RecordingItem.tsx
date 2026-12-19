import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { days, formatDate } from '../lib/bible';
import { confirmDestructive, playableUri, shareRecording } from '../lib/platform';
import { makeStyles, radius, space, useTheme } from '../lib/theme';
import { useVoice, VoiceEntry } from '../lib/Voice';
import { Cover } from './Cover';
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
  const { colors } = useTheme();
  const s = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={({ pressed }) => [s.play, playing && s.playOn, pressed && { opacity: 0.8 }]}>
      <Ionicons name={playing ? 'pause' : 'play'} size={18} color={playing ? colors.onGold : colors.gold} style={!playing && { marginLeft: 2 }} />
    </Pressable>
  );
}

const BIBLE_BOOKS = new Set(days.flatMap((d) => d[1].map((c) => c[0].toLowerCase())));

/** "Genesis 7, Genesis 8" → "Genesis", so Bible-tagged recordings get that book's cover. */
const bookOf = (ref: string) => {
  const candidate = ref.replace(/\s*\d[\s\S]*$/, '').trim();
  return BIBLE_BOOKS.has(candidate.toLowerCase()) ? candidate : '';
};

function Header({ entry, playing, onPlay, onToggle, duration }: { entry: VoiceEntry; playing: boolean; onPlay: () => void; onToggle: () => void; duration?: number }) {
  const s = useStyles();
  const book = entry.kind === 'Prayer' ? '' : bookOf(entry.ref);
  const length = duration ?? entry.durationMs;
  return (
    <View style={s.head}>
      <Pressable onPress={onToggle} accessibilityRole="button" style={s.headMain}>
        {book ? (
          <Cover title={book} size={46} />
        ) : (
          <Cover title={titleOf(entry)} size={46} icon={entry.kind === 'Prayer' ? 'heart-outline' : 'mic-outline'} tone="#4b6584" />
        )}
        <View style={s.headText}>
          <Text style={s.title} numberOfLines={1}>
            {titleOf(entry)}
          </Text>
          <Text style={s.meta} numberOfLines={1}>
            {formatDate(entry.date)}
            {clockTime(entry.createdAt)}
            {entry.id == null ? ' · unsaved' : ''}
          </Text>
          {length ? <Text style={s.duration}>{hms(length)}</Text> : null}
        </View>
      </Pressable>
      <PlayCircle playing={playing} onPress={onPlay} label={`${playing ? 'Pause' : 'Play'} ${titleOf(entry)}`} />
    </View>
  );
}

/** Finds a uri the player can load (on the website, recordings come out of browser storage first). */
function OpenItem(props: { entry: VoiceEntry; autoPlay: boolean; onClose: () => void }) {
  const s = useStyles();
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
  const { colors } = useTheme();
  const s = useStyles();
  const { saveText, deleteEntry } = useVoice();
  const player = useAudioPlayer(src);
  const st = useAudioPlayerStatus(player);
  const levels = useMemo(() => seededLevels(entry.id ?? entry.uri, 44), [entry.id, entry.uri]);
  const [original, setOriginal] = useState(entry.original);
  const [editing, setEditing] = useState(false);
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
    const ok = await saveText(entry, original, entry.revised);
    setNote(ok ? 'Saved. The original audio was not changed.' : 'Could not save the text. Copy it before closing.');
    if (ok) setEditing(false);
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
        <Text style={s.elapsed}>
          {hms(st.currentTime * 1000)} / {hms(total)}
        </Text>
      </View>

      <View style={s.notes}>
        {entry.cross ? <Text style={s.cross}>Related passages: {entry.cross}</Text> : null}
        <Text style={s.fieldLabel}>Transcript for review</Text>
        {editing ? (
          <TextInput
            value={original}
            onChangeText={setOriginal}
            multiline
            autoFocus
            placeholder="Type or dictate a transcript after listening."
            placeholderTextColor={colors.faint}
            style={s.input}
            accessibilityLabel="Transcript for review"
          />
        ) : (
          <Pressable onPress={() => setEditing(true)} accessibilityRole="button" accessibilityLabel="Edit transcript" style={s.transcriptWrap}>
            {original.trim() ? (
              <Text style={s.transcriptText}>{original}</Text>
            ) : (
              <Text style={s.transcriptEmpty}>No transcript was saved.</Text>
            )}
          </Pressable>
        )}
        <View style={s.actionRow}>
          <Pressable
            onPress={() => (editing ? save() : setEditing(true))}
            accessibilityRole="button"
            style={({ pressed }) => [s.saveText, editing && s.saveTextActive, pressed && { opacity: 0.8 }]}
          >
            <Ionicons
              name={editing ? 'save-outline' : original.trim() ? 'create-outline' : 'add-outline'}
              size={16}
              color={editing ? colors.onGold : colors.text}
            />
            <Text style={[s.saveTextLabel, editing && { color: colors.onGold }]}>
              {editing ? 'Save text' : original.trim() ? 'Edit text' : 'Add text'}
            </Text>
          </Pressable>
          <View style={s.actionIcons}>
            <Pressable onPress={share} accessibilityRole="button" accessibilityLabel="Share or save the original recording" style={[s.tool, s.toolShare]}>
              <Ionicons name="share-social-outline" size={18} color={colors.success} />
            </Pressable>
            <Pressable onPress={remove} accessibilityRole="button" accessibilityLabel="Delete recording" style={[s.tool, s.toolDanger]}>
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </Pressable>
          </View>
        </View>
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
  const s = useStyles();
  if (open) return <OpenItem entry={entry} autoPlay={autoPlay} onClose={onClose} />;
  return (
    <View style={s.card}>
      <Header entry={entry} playing={false} onPlay={() => onOpen(true)} onToggle={() => onOpen(false)} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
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
  headMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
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
  duration: { color: colors.faint, fontSize: 11, marginTop: 2, fontVariant: ['tabular-nums'] },
  waveBox: { marginTop: space.md, paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: colors.inputBg, alignItems: 'center' },
  tools: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md },
  tool: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  toolDanger: { backgroundColor: colors.dangerSoft },
  toolShare: { backgroundColor: colors.successSoft },
  elapsed: { marginLeft: 'auto', color: colors.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
  notes: { marginTop: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border },
  cross: { color: colors.muted, fontSize: 13, marginBottom: space.sm },
  fieldLabel: { color: colors.muted, fontSize: 13, marginBottom: 6 },
  transcriptWrap: { minHeight: 40, paddingVertical: 6, marginBottom: space.md },
  transcriptText: { color: colors.text, fontSize: 15, lineHeight: 22 },
  transcriptEmpty: { color: colors.faint, fontSize: 14, fontStyle: 'italic' },
  input: {
    minHeight: 56,
    backgroundColor: 'transparent',
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
    paddingHorizontal: 0,
    paddingVertical: 6,
    textAlignVertical: 'top',
    marginBottom: space.md,
  },
  actionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  actionIcons: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  saveText: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.inputBorder,
  },
  saveTextActive: { backgroundColor: colors.gold, borderColor: colors.gold },
  saveTextLabel: { color: colors.text, fontSize: 14, fontWeight: '600' },
  note: { color: colors.muted, fontSize: 13, marginTop: space.sm },
}));
