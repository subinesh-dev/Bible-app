import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, createElement, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';

/** Dark: navy background with sandal-gold accents (the app's original look). */
export const dark = {
  bg: '#101a25',
  bgTop: '#1d2d40',
  card: '#182535',
  cardRaised: '#1f2f42',
  border: '#43546a',
  inputBorder: '#718299',
  inputBg: '#14202d',
  text: '#f8f2e5',
  muted: '#ccd5df',
  faint: '#8d9bab',
  /** The accent: buttons, highlights, active tab. */
  gold: '#f1d18b',
  goldSoft: 'rgba(241, 209, 139, 0.14)',
  /** Text and icons drawn on top of the accent. */
  onGold: '#251c10',
  focus: '#93d4ff',
  danger: '#ff9b8f',
  dangerSoft: 'rgba(255, 155, 143, 0.14)',
  success: '#9fdcae',
  successSoft: 'rgba(159, 220, 174, 0.14)',
  /** The red of the record button while recording. */
  record: '#c2493d',
  /** Behind the phone-width column on wide web screens. */
  outer: '#0b1118',
  outerBorder: '#1c2836',
};

export type Palette = typeof dark;

/**
 * Light: the same two colours swapped — sandal for the background and surfaces,
 * navy for the accent. Text values are chosen to keep at least 4.5:1 contrast.
 */
export const light: Palette = {
  bg: '#efe2c4',
  bgTop: '#e6d5b0',
  card: '#f7ecd3',
  cardRaised: '#fbf4e2',
  border: '#d6c091',
  inputBorder: '#94804f',
  inputBg: '#fbf5e6',
  text: '#16212f',
  muted: '#3d4a5b',
  faint: '#5a6573',
  gold: '#1f3048',
  goldSoft: 'rgba(31, 48, 72, 0.10)',
  onGold: '#f6ead0',
  focus: '#1f6fd1',
  danger: '#a8322a',
  dangerSoft: 'rgba(168, 50, 42, 0.10)',
  success: '#2f6f46',
  successSoft: 'rgba(47, 111, 70, 0.12)',
  record: '#b23a2f',
  outer: '#e2d2ad',
  outerBorder: '#d6c091',
};

/** The accent colour at a given opacity, for halos and soft fills. */
export function withAlpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

export const serif = Platform.select({ ios: 'Georgia', default: 'serif' });

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

// ---------------------------------------------------------------------------
// Theme state

export type ThemeMode = 'system' | 'light' | 'dark';
type Theme = { colors: Palette; scheme: 'light' | 'dark'; mode: ThemeMode; setMode: (m: ThemeMode) => void };

const KEY = 'bible-theme-v1';
const Ctx = createContext<Theme>({ colors: dark, scheme: 'dark', mode: 'system', setMode: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'system') setModeState(v);
      })
      .catch(() => {});
  }, []);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(KEY, m).catch(() => {});
  }, []);

  const scheme: 'light' | 'dark' = mode === 'system' ? (system === 'light' ? 'light' : 'dark') : mode;
  const value = useMemo<Theme>(() => ({ colors: scheme === 'light' ? light : dark, scheme, mode, setMode }), [scheme, mode, setMode]);
  return createElement(Ctx.Provider, { value }, children);
}

export const useTheme = () => useContext(Ctx);

/**
 * Declares a style sheet that depends on the theme. Call the returned hook inside a
 * component to get styles for the current colours; each palette's sheet is built once.
 */
/** The style map StyleSheet.create accepts, taken from its own signature. */
type Styles = Parameters<typeof StyleSheet.create>[0];

export function makeStyles<S extends Styles>(build: (c: Palette) => S & Styles): () => Readonly<S> {
  const cache = new Map<Palette, Readonly<S>>();
  return function useThemedStyles() {
    const { colors } = useTheme();
    const hit = cache.get(colors);
    if (hit) return hit;
    const sheet = StyleSheet.create<S>(build(colors));
    cache.set(colors, sheet);
    return sheet;
  };
}
