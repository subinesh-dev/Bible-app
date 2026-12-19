import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const KEY = 'bible-auth-v1';

export type Provider = 'email' | 'google' | 'apple';

export type User = {
  id: string;
  name: string;
  email: string;
  provider: Provider;
};

/**
 * Guest: the app is fully usable with everything kept on this device.
 * Account: the same, plus whatever the backend syncs once it is connected.
 */
export type Session = { kind: 'guest'; since: number } | { kind: 'account'; user: User; since: number };

type AuthState = {
  /** null until the stored session has been read. */
  session: Session | null;
  ready: boolean;
  isGuest: boolean;
  user: User | null;
  /** The name to show in the UI for whoever is using the app. */
  displayName: string;
  /** False until the Supabase keys are in place; the sign-in screens say so. */
  backendReady: boolean;
  continueAsGuest: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<string>;
  signUp: (name: string, email: string, password: string) => Promise<string>;
  signInWith: (provider: Provider) => Promise<string>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

/**
 * Set once the Supabase project exists:
 *   EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY
 * Only the anon (publishable) key belongs here — never the service role key,
 * because everything in a mobile app's bundle is readable by anyone who has it.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
const BACKEND_READY = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

const NOT_CONNECTED = 'Accounts aren’t switched on yet. Keep using the app as a guest — nothing will be lost when sign-in arrives.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setSession(JSON.parse(raw));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const save = useCallback(async (next: Session | null) => {
    setSession(next);
    try {
      if (next) await AsyncStorage.setItem(KEY, JSON.stringify(next));
      else await AsyncStorage.removeItem(KEY);
    } catch {
      // The session stays for this run even if it could not be written.
    }
  }, []);

  const continueAsGuest = useCallback(() => save({ kind: 'guest', since: Date.now() }), [save]);

  // These three reach the backend once Supabase is wired in. Until then they
  // say so plainly rather than pretending to sign anyone in.
  const signIn = useCallback(async (_email: string, _password: string) => NOT_CONNECTED, []);
  const signUp = useCallback(async (_name: string, _email: string, _password: string) => NOT_CONNECTED, []);
  const signInWith = useCallback(async (_provider: Provider) => NOT_CONNECTED, []);

  /** Signing out leaves the app in guest mode; readings and recordings stay on the device. */
  const signOut = useCallback(() => save({ kind: 'guest', since: Date.now() }), [save]);

  const value = useMemo<AuthState>(() => {
    const user = session?.kind === 'account' ? session.user : null;
    return {
      session,
      ready,
      isGuest: session?.kind === 'guest',
      user,
      displayName: user?.name || 'Guest',
      backendReady: BACKEND_READY,
      continueAsGuest,
      signIn,
      signUp,
      signInWith,
      signOut,
    };
  }, [session, ready, continueAsGuest, signIn, signUp, signInWith, signOut]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
