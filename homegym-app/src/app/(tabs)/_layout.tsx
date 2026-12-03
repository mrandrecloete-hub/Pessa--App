import { Tabs } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '@/components/Icon';
import { colors } from '@/theme/tokens';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Home', icon: 'home' }, { name: 'workouts', title: 'Workouts', icon: 'workouts' },
  { name: 'coach', title: 'AI Coach', icon: 'coach' }, { name: 'progress', title: 'Progress', icon: 'progress' }, { name: 'profile', title: 'Profile', icon: 'profile' },
];
export default function TabsLayout() {
  const insets = useSafeAreaInsets(); // phones with an on-screen navigation bar report it here
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: colors.lime, tabBarInactiveTintColor: colors.text3,
      tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
      tabBarStyle: { backgroundColor: '#070A05', borderTopColor: colors.borderStrong, borderTopWidth: 1, height: 62 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 4 },
    }}>
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title, tabBarAccessibilityLabel: t.title,
          tabBarIcon: ({ color, focused }) => <Icon name={t.icon} size={focused ? 26 : 24} color={String(color)} /> }} />
      ))}
    </Tabs>
  );
}
