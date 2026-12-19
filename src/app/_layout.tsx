import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { AppProvider } from '../lib/AppState';
import { AuthProvider } from '../lib/Auth';
import { makeStyles, ThemeProvider, useTheme } from '../lib/theme';
import { VoiceProvider } from '../lib/Voice';

/** On the website, keep the app phone-width and centred on large screens. */
function Frame({ children }: { children: ReactNode }) {
  const frame = useFrameStyles();
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <View style={frame.outer}>
      <View style={frame.inner}>{children}</View>
    </View>
  );
}

const useFrameStyles = makeStyles((colors) => ({
  outer: { flex: 1, backgroundColor: colors.outer, alignItems: 'center' },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    backgroundColor: colors.bg,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.outerBorder,
  },
}));

/** Everything that depends on the theme, inside the ThemeProvider. */
function Shell() {
  const { colors, scheme } = useTheme();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Frame>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="player" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="appearance" />
          <Stack.Screen name="account" />
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-in-email" />
          <Stack.Screen name="sign-up" />
          <Stack.Screen name="about" />
          <Stack.Screen name="privacy" />
        </Stack>
      </Frame>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppProvider>
          <VoiceProvider>
            <Shell />
          </VoiceProvider>
        </AppProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
