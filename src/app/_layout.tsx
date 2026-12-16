import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ComponentProps, ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { RaisedTabBar } from '../components/RaisedTabBar';
import { AppProvider } from '../lib/AppState';
import { colors } from '../lib/theme';
import { VoiceProvider } from '../lib/Voice';

type IconName = ComponentProps<typeof Ionicons>['name'];
const icon =
  (on: IconName, off: IconName) =>
  ({ color, focused, size }: { color: unknown; focused: boolean; size: number }) => (
    <Ionicons name={focused ? on : off} size={size} color={color as string} />
  );

/** On the website, keep the app phone-width and centred on large screens. */
function Frame({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <View style={frame.outer}>
      <View style={frame.inner}>{children}</View>
    </View>
  );
}

const frame = StyleSheet.create({
  outer: { flex: 1, backgroundColor: '#0b1118', alignItems: 'center' },
  inner: { flex: 1, width: '100%', maxWidth: 520, backgroundColor: colors.bg, borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#1c2836' },
});

export default function RootLayout() {
  return (
    <AppProvider>
      <VoiceProvider>
        <StatusBar style="light" />
        <Frame>
        <Tabs
          tabBar={(props) => <RaisedTabBar {...props} />}
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: colors.bg },
            tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
            tabBarActiveTintColor: colors.gold,
            tabBarInactiveTintColor: colors.faint,
          }}
        >
          <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: icon('today', 'today-outline') }} />
          <Tabs.Screen name="read" options={{ title: 'Read', tabBarIcon: icon('book', 'book-outline') }} />
          <Tabs.Screen name="journal" options={{ title: 'Journal', tabBarIcon: icon('journal', 'journal-outline') }} />
          <Tabs.Screen name="prayer" options={{ title: 'Prayer', tabBarIcon: icon('heart', 'heart-outline') }} />
        </Tabs>
        </Frame>
      </VoiceProvider>
    </AppProvider>
  );
}
