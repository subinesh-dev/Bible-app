import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from './AppState';
import { localDate } from './bible';
import { deleteRecording, hasAudio, persistRecording } from './platform';

const KEY = 'bible-voice-local-v1';
const RECORDING_OPTIONS = { ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true };

export type Kind = 'Thought' | 'Prayer';
export type VoiceEntry = {
  /** null when the recording could not be saved to app storage. */
  id: string | null;
  kind: Kind;
  ref: string;
  cross: string;
  date: string;
  uri: string;
  original: string;
  revised: string;
  /** Length of the recording, when known. */
  durationMs?: number;
  /** When it was recorded (ms since epoch). */
  createdAt?: number;
};

type VoiceState = {
  entries: VoiceEntry[];
  recordingKind: Kind | null;
  busy: boolean;
  durationMillis: number;
  /** Live input level in dBFS (about -160 to 0) while recording. */
  metering: number | undefined;
  message: Record<Kind, string>;
  say: (kind: Kind, text: string) => void;
  recordingPaused: boolean;
  startRecording: (kind: Kind, ref: string, cross: string) => Promise<void>;
  stopRecording: (customRef?: string) => Promise<void>;
  togglePauseRecording: () => void;
  discardRecording: () => Promise<void>;
  saveText: (entry: VoiceEntry, original: string, revised: string) => Promise<boolean>;
  deleteEntry: (entry: VoiceEntry) => Promise<void>;
};

const Ctx = createContext<VoiceState | null>(null);

export function useVoice() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useVoice outside VoiceProvider');
  return v;
}

export function VoiceProvider({ children }: { children: ReactNode }) {
  const { pauseIfPlaying } = useApp();
  const recorder = useAudioRecorder(RECORDING_OPTIONS);
  const recorderState = useAudioRecorderState(recorder, 100);
  const durationRef = useRef(0);
  durationRef.current = recorderState.durationMillis || durationRef.current;
  const [saved, setSaved] = useState<VoiceEntry[]>([]);
  const [unsaved, setUnsaved] = useState<VoiceEntry[]>([]);
  const [recordingKind, setRecordingKind] = useState<Kind | null>(null);
  const [busy, setBusy] = useState(false);
  const [recordingPaused, setRecordingPaused] = useState(false);
  const [message, setMessage] = useState<Record<Kind, string>>({ Thought: '', Prayer: '' });
  const savedRef = useRef<VoiceEntry[]>([]);
  const pending = useRef<{ kind: Kind; ref: string; cross: string } | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        savedRef.current = raw ? JSON.parse(raw) : [];
        setSaved(savedRef.current);
      })
      .catch(() => {});
  }, []);

  const say = useCallback((kind: Kind, text: string) => setMessage((m) => ({ ...m, [kind]: text })), []);

  const writeSaved = useCallback(async (next: VoiceEntry[]) => {
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    savedRef.current = next;
    setSaved(next);
  }, []);

  const startRecording = useCallback(
    async (kind: Kind, ref: string, cross: string) => {
      if (busy) return;
      setBusy(true);
      say(kind, 'Waiting for microphone permission…');
      pauseIfPlaying();
      try {
        const perm = await requestRecordingPermissionsAsync();
        if (!perm.granted) {
          setBusy(false);
          say(kind, 'Microphone not available or permission was declined. You can type instead.');
          return;
        }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        durationRef.current = 0;
        await recorder.prepareToRecordAsync();
        recorder.record();
        pending.current = { kind, ref, cross };
        setRecordingKind(kind);
        say(kind, 'Recording… tap Stop & save when you’re done.');
      } catch {
        setBusy(false);
        setRecordingKind(null);
        say(kind, 'Microphone not available or permission was declined. You can type instead.');
      }
    },
    [busy, pauseIfPlaying, recorder, say],
  );

  const stopRecording = useCallback(async (customRef?: string) => {
    const meta = pending.current;
    if (!meta) return;
    pending.current = null;
    setRecordingKind(null);
    setRecordingPaused(false);
    const durationMs = durationRef.current;
    try {
      await recorder.stop();
    } catch {
      setBusy(false);
      say(meta.kind, 'Recording failed. No audio was saved.');
      return;
    }
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    setBusy(false);
    const uri = recorder.uri;
    if (!uri || !(await hasAudio(uri))) {
      say(meta.kind, 'No audio was captured.');
      return;
    }
    const id = `${Date.now()}`;
    const finalRef = customRef?.trim() || meta.ref;
    const base = { kind: meta.kind, ref: finalRef, cross: meta.cross, date: localDate(), original: '', revised: '', durationMs, createdAt: Number(id) };
    try {
      const saved = await persistRecording(uri, id);
      await writeSaved([{ ...base, id, uri: saved }, ...savedRef.current]);
      say(meta.kind, 'Saved. You’ll find it in your recordings below.');
    } catch {
      setUnsaved((u) => [{ ...base, id: null, uri }, ...u]);
      say(meta.kind, 'App storage is unavailable. Share this recording now to keep it.');
    }
  }, [recorder, say, writeSaved]);

  const togglePauseRecording = useCallback(() => {
    const meta = pending.current;
    if (!meta) return;
    if (recordingPaused) {
      recorder.record();
      setRecordingPaused(false);
      say(meta.kind, 'Recording… tap Stop & save when you’re done.');
    } else {
      recorder.pause();
      setRecordingPaused(true);
      say(meta.kind, 'Paused. Tap resume to continue, or Stop & save.');
    }
  }, [recorder, recordingPaused, say]);

  const discardRecording = useCallback(async () => {
    const meta = pending.current;
    if (!meta) return;
    pending.current = null;
    setRecordingKind(null);
    setRecordingPaused(false);
    try {
      await recorder.stop();
      await deleteRecording(recorder.uri);
    } catch {}
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    setBusy(false);
    say(meta.kind, 'Recording discarded. Nothing was saved.');
  }, [recorder, say]);

  const saveText = useCallback(
    async (entry: VoiceEntry, original: string, revised: string) => {
      if (entry.id == null) return false;
      try {
        await writeSaved(savedRef.current.map((e) => (e.id === entry.id ? { ...e, original, revised } : e)));
        return true;
      } catch {
        return false;
      }
    },
    [writeSaved],
  );

  const deleteEntry = useCallback(
    async (entry: VoiceEntry) => {
      await deleteRecording(entry.uri);
      if (entry.id == null) setUnsaved((u) => u.filter((e) => e !== entry));
      else await writeSaved(savedRef.current.filter((e) => e.id !== entry.id));
    },
    [writeSaved],
  );

  const entries = useMemo(() => [...unsaved, ...saved], [unsaved, saved]);

  const value = useMemo<VoiceState>(
    () => ({
      entries,
      recordingKind,
      busy,
      durationMillis: recorderState.durationMillis,
      metering: recorderState.metering,
      message,
      say,
      recordingPaused,
      startRecording,
      stopRecording,
      togglePauseRecording,
      discardRecording,
      saveText,
      deleteEntry,
    }),
    [entries, recordingKind, busy, recorderState.durationMillis, recorderState.metering, message, say, recordingPaused, startRecording, stopRecording, togglePauseRecording, discardRecording, saveText, deleteEntry],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
