import { Ionicons } from '@expo/vector-icons';
import AntDesign from '@expo/vector-icons/AntDesign';
import Foundation from '@expo/vector-icons/Foundation';
import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddExpenseSheet } from '@/components/add-expense-sheet';
import { HapticTab } from '@/components/haptic-tab';
import { typography } from '@/constants/typography';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

export default function TabLayout() {
  const { colors } = useBudgetTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarButton: HapticTab,
          tabBarHideOnKeyboard: true,
          tabBarActiveTintColor: colors.accentStrong,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            backgroundColor: colors.tabBar,
            borderTopColor: colors.border,
            borderTopWidth: 1,
            height: 62 + insets.bottom,
            paddingBottom: Math.max(insets.bottom, 10),
            paddingTop: 8,
          },
          tabBarLabelStyle: {
            ...typography.caption,
            fontWeight: '700',
          },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, focused }) => (
              <View style={[styles.iconPill, focused ? { backgroundColor: colors.mint } : styles.iconPillInactive]}>
                <Foundation name="home" size={22} color={color} />
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="activity"
          options={{
            title: 'Activity',
            tabBarIcon: ({ color, focused }) => (
              <View style={[styles.iconPill, focused ? { backgroundColor: colors.mint } : styles.iconPillInactive]}>
                <AntDesign name="history" size={20} color={color} />
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="spaces"
          options={{
            title: 'Spaces',
            tabBarIcon: ({ color, focused }) => (
              <View style={[styles.iconPill, focused ? { backgroundColor: colors.mint } : styles.iconPillInactive]}>
                <Ionicons name="people" size={22} color={color} />
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="budgets"
          options={{
            title: 'Budgets',
            tabBarIcon: ({ color, focused }) => (
              <View style={[styles.iconPill, focused ? { backgroundColor: colors.border } : styles.iconPillInactive]}>
                <Ionicons name="wallet" size={22} color={color} />
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            href: null,
          }}
        />
        <Tabs.Screen
          name="categories"
          options={{
            href: null,
          }}
        />
      </Tabs>

      <AddExpenseSheet />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  iconPill: {
    alignItems: 'center',
    borderRadius: 999,
    justifyContent: 'center',
    minHeight: 28,
    minWidth: 56,
    paddingHorizontal: 10,
  },
  iconPillInactive: {
    backgroundColor: 'transparent',
  },
});
