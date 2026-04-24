import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Tabs } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

export default function TabLayout() {
  const { colors } = useBudgetTheme();
  const insets = useSafeAreaInsets();
  const isIOS = Platform.OS === 'ios';

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accentStrong,
        tabBarInactiveTintColor: colors.textMuted,
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: isIOS ? colors.surface : colors.surfaceRaised,
          borderTopColor: isIOS ? colors.border : 'transparent',
          borderTopWidth: isIOS ? StyleSheet.hairlineWidth : 0,
          paddingTop: isIOS ? 6 : 10,
          height: (isIOS ? 58 : 66) + insets.bottom,
          shadowColor: colors.shadow,
          shadowOpacity: isIOS ? 0.06 : 0,
          shadowRadius: isIOS ? 12 : 0,
          shadowOffset: { width: 0, height: -5 },
          elevation: isIOS ? 0 : 3,
        },
        tabBarLabelStyle: {
          fontSize: isIOS ? 11 : 12,
          fontWeight: isIOS ? '600' : '700',
        },
        tabBarItemStyle: {
          borderRadius: isIOS ? 12 : 16,
          marginHorizontal: isIOS ? 0 : 4,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => (
            isIOS
              ? <IconSymbol size={20} name="house.fill" color={color} />
              : <MaterialIcons size={22} name="home-filled" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'History',
          tabBarIcon: ({ color }) => (
            isIOS
              ? <IconSymbol size={20} name="clock.fill" color={color} />
              : <MaterialIcons size={22} name="history" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color }) => (
            isIOS
              ? <IconSymbol size={20} name="gearshape.fill" color={color} />
              : <MaterialIcons size={22} name="settings" color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
