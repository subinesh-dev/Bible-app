import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Chapter, DAY_COUNT, days, localDate, segmentCount, segments, todayIndex } from './bible';

const KEY = 'bible-year-v1';

export type TypedNote = { ref: string; text: string; date: string };
type Saved = { p: Record<string, number>; notes: TypedNote[] };

type AppState = {
  ready: boolean;
  day: number;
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
  // Typed reflections
  notes: TypedNote[];
  addNote: (n: Omit<TypedNote, 'date'>) => Promise<boolean>;
  deleteNote: (n: TypedNote) => Promise<void>;
};

const Ctx = createContext<AppState | null>(null);

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [day, setDay] = useState(todayIndex);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<TypedNote[]>([]);
  const [active, setActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [spoken, setSpoken] = useState<Chapter | null>(null);
  const [error, setError] = useState('');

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
      await AsyncStorage.setItem(KEY, JSON.stringify({ p: progressRef.current, notes: notesRef.current }));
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
      rate: 0.9,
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

  const pauseIfPlaying = useCallback(() => {
    if (active && !paused) togglePause();
  }, [active, paused, togglePause]);

  const goTo = useCallback(
    (i: number) => {
      if (Number.isInteger(i) && i >= 0 && i < DAY_COUNT) {
        setDay(i);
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

  const value = useMemo<AppState>(
    () => ({ ready, day, goTo, pos, done, active, paused, spoken, error, start, togglePause, pauseIfPlaying, stop, notes, addNote, deleteNote }),
    [ready, day, goTo, pos, done, active, paused, spoken, error, start, togglePause, pauseIfPlaying, stop, notes, addNote, deleteNote],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const dayChapters = (i: number) => days[i][1];
