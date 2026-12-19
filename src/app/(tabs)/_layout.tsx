import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import { ComponentProps } from 'react';
import { View } from 'react-native';
import { RaisedTabBar } from '../../components/RaisedTabBar';
import { useAuth } from '../../lib/Auth';
import { useTheme } from '../../lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
const icon =
  (on: IconName, off: IconName) =>
  ({ color, focused, size }: { color: unknown; focused: boolean; size: number }) => (
    <Ionicons name={focused ? on : off} size={size} color={color as string} />
  );

export default function TabsLayout() {
  const { colors } = useTheme();
  const { ready, session } = useAuth();

  // Wait for the stored session, then send first-time users to the welcome screen.
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (!session) return <Redirect href="/welcome" />;

  return (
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
  );
}
