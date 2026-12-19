import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './Auth';
import { Chapter, DAY_COUNT, dayIndexFromStart, days, localDate, planDayDate, segmentCount, segments, todayIndex } from './bible';

const KEY = 'bible-year-v1';

export type TypedNote = { ref: string; text: string; date: string };
type Saved = { p: Record<string, number>; notes: TypedNote[]; s?: number; v?: string | null };

/** Playback speeds offered in the player, as multiples of the normal reading pace. */
export const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const BASE_RATE = 0.9;

type AppState = {
  ready: boolean;
  day: number;
  today: number;
  dateOf: (i: number) => string;
  goTo: (i: number) => void;
  /** Segments heard in a chapter. */
  pos: (c: Chapter) => number;
  done: (c: Chapter) => boolean;
  // Device-voice player
  active: boolean;
  paused: boolean;
  spoken: Chapter | null;
  error: string;
  start: (chs: Chapter[]) => void;
  togglePause: () => void;
  pauseIfPlaying: () => void;
  stop: () => void;
  /** Stops whatever is playing and plays these chapters now, from where each was left. */
  play: (chs: Chapter[]) => void;
  /** Moves within a chapter to a segment, and carries on playing if it was. */
  seek: (c: Chapter, segment: number) => void;
  speed: number;
  setSpeed: (x: number) => void;
  voiceId: string | null;
  setVoiceId: (id: string | null) => void;
  // Typed reflections
  notes: TypedNote[];
  addNote: (n: Omit<TypedNote, 'date'>) => Promise<boolean>;
  deleteNote: (n: TypedNote) => Promise<void>;
  /** Wipes reading progress and typed reflections from this device. */
  clearAll: () => Promise<void>;
};

const Ctx = createContext<AppState | null>(null);

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const startIso = useMemo(() => (session ? localDate(new Date(session.since)) : null), [session]);
  const today = useMemo(() => (startIso ? dayIndexFromStart(startIso) : todayIndex()), [startIso]);
  const dateOf = useCallback((i: number) => (startIso ? planDayDate(startIso, i) : days[i][0]), [startIso]);
  const [ready, setReady] = useState(false);
  const [dayOverride, setDayOverride] = useState<number | null>(null);
  const day = dayOverride ?? today;
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<TypedNote[]>([]);
  const [active, setActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [spoken, setSpoken] = useState<Chapter | null>(null);
  const [error, setError] = useState('');
  const [speed, setSpeedState] = useState(1);
  const speedRef = useRef(1);
  const [voiceId, setVoiceIdState] = useState<string | null>(null);
  const voiceIdRef = useRef<string | null>(null);

  // Refs mirror state for use inside speech callbacks.
  const progressRef = useRef(progress);
  const notesRef = useRef(notes);
  const queue = useRef<Chapter[]>([]);
  const generation = useRef(0);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const s = raw ? (JSON.parse(raw) as Partial<Saved>) : {};
        progressRef.current = s.p ?? {};
        notesRef.current = s.notes ?? [];
        if (s.s && SPEEDS.includes(s.s)) {
          speedRef.current = s.s;
          setSpeedState(s.s);
        }
        if (typeof s.v === 'string' && s.v) {
          voiceIdRef.current = s.v;
          setVoiceIdState(s.v);
        }
        setProgress(progressRef.current);
        setNotes(notesRef.current);
      })
      .catch(() => {})
      .finally(() => setReady(true));
    return () => {
      generation.current++;
      Speech.stop();
    };
  }, []);

  const persist = useCallback(async () => {
    try {
      await AsyncStorage.setItem(KEY, JSON.stringify({ p: progressRef.current, notes: notesRef.current, s: speedRef.current, v: voiceIdRef.current }));
      return true;
    } catch {
      return false;
    }
  }, []);

  const pos = useCallback((c: Chapter) => Math.min(segmentCount(c), progress[c[2]] ?? 0), [progress]);
  const done = useCallback((c: Chapter) => pos(c) === segmentCount(c), [pos]);
  const doneNow = (c: Chapter) => (progressRef.current[c[2]] ?? 0) >= segmentCount(c);

  const stop = useCallback(() => {
    generation.current++;
    queue.current = [];
    setActive(false);
    setPaused(false);
    setSpoken(null);
    Speech.stop();
  }, []);

  const speakNext = useCallback(() => {
    const q = queue.current;
    while (q.length && doneNow(q[0])) q.shift();
    if (!q.length) {
      setActive(false);
      setSpoken(null);
      return;
    }
    const c = q[0];
    const i = Math.min(segmentCount(c), progressRef.current[c[2]] ?? 0);
    const gen = ++generation.current;
    setActive(true);
    setSpoken(c);
    Speech.speak(segments(c)[i], {
      language: 'en',
      rate: BASE_RATE * speedRef.current,
      ...(voiceIdRef.current && !voiceIdRef.current.startsWith('kokoro:') ? { voice: voiceIdRef.current } : {}),
      onDone: () => {
        if (gen !== generation.current) return;
        progressRef.current = { ...progressRef.current, [c[2]]: i + 1 };
        setProgress(progressRef.current);
        persist();
        speakNext();
      },
      onError: () => {
        if (gen !== generation.current) return;
        stop();
        setError('Audio did not finish. Tap Listen to retry from the unfinished segment.');
      },
    });
  }, [persist, stop]);

  const start = useCallback(
    (chs: Chapter[]) => {
      if (active) return;
      setError('');
      setPaused(false);
      Speech.stop(); // interrupt anything else speaking, such as a prayer
      queue.current = chs.filter((c) => !doneNow(c));
      speakNext();
    },
    [active, speakNext],
  );

  // Android cannot pause speech, so pausing stops the current segment and resuming replays it.
  const togglePause = useCallback(() => {
    if (!active) return;
    if (paused) {
      setPaused(false);
      speakNext();
    } else {
      generation.current++;
      setPaused(true);
      Speech.stop();
    }
  }, [active, paused, speakNext]);

  /** Restarts the current segment so a change (speed, position) is heard straight away. */
  const respeak = useCallback(() => {
    generation.current++;
    Speech.stop();
    speakNext();
  }, [speakNext]);

  const play = useCallback(
    (chs: Chapter[]) => {
      generation.current++;
      Speech.stop();
      setError('');
      setPaused(false);
      // A chapter already heard in full is played again from its start.
      const allDone = chs.length > 0 && chs.every(doneNow);
      if (allDone) {
        for (const c of chs) progressRef.current = { ...progressRef.current, [c[2]]: 0 };
        setProgress(progressRef.current);
        persist();
      }
      queue.current = chs.filter((c) => !doneNow(c));
      speakNext();
    },
    [persist, speakNext],
  );

  const seek = useCallback(
    (c: Chapter, segment: number) => {
      const to = Math.max(0, Math.min(segmentCount(c) - 1, Math.round(segment)));
      progressRef.current = { ...progressRef.current, [c[2]]: to };
      setProgress(progressRef.current);
      persist();
      if (active && !paused && spoken?.[2] === c[2]) respeak();
    },
    [active, paused, spoken, persist, respeak],
  );

  const setSpeed = useCallback(
    (x: number) => {
      speedRef.current = x;
      setSpeedState(x);
      persist();
      if (active && !paused) respeak();
    },
    [active, paused, persist, respeak],
  );

  const setVoiceId = useCallback(
    (id: string | null) => {
      voiceIdRef.current = id;
      setVoiceIdState(id);
      persist();
      if (active && !paused) respeak();
    },
    [active, paused, persist, respeak],
  );

  const pauseIfPlaying = useCallback(() => {
    if (active && !paused) togglePause();
  }, [active, paused, togglePause]);

  const goTo = useCallback(
    (i: number) => {
      if (Number.isInteger(i) && i >= 0 && i < DAY_COUNT) {
        setDayOverride(i);
        stop();
      }
    },
    [stop],
  );

  const addNote = useCallback(
    async (n: Omit<TypedNote, 'date'>) => {
      notesRef.current = [...notesRef.current, { ...n, date: localDate() }];
      setNotes(notesRef.current);
      return persist();
    },
    [persist],
  );

  const deleteNote = useCallback(
    async (n: TypedNote) => {
      notesRef.current = notesRef.current.filter((x) => x !== n);
      setNotes(notesRef.current);
      await persist();
    },
    [persist],
  );

  const clearAll = useCallback(async () => {
    stop();
    progressRef.current = {};
    notesRef.current = [];
    setProgress({});
    setNotes([]);
    try {
      await AsyncStorage.removeItem(KEY);
    } catch {}
  }, [stop]);

  const value = useMemo<AppState>(
    () => ({ ready, day, today, dateOf, goTo, pos, done, active, paused, spoken, error, start, togglePause, pauseIfPlaying, stop, play, seek, speed, setSpeed, voiceId, setVoiceId, notes, addNote, deleteNote, clearAll }),
    [ready, day, today, dateOf, goTo, pos, done, active, paused, spoken, error, start, togglePause, pauseIfPlaying, stop, play, seek, speed, setSpeed, voiceId, setVoiceId, notes, addNote, deleteNote, clearAll],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const dayChapters = (i: number) => days[i][1];
