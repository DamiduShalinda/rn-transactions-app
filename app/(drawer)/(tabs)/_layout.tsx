import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import { Tabs } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddExpenseSheet } from '@/components/add-expense-sheet';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

const icons = {
  index: 'home-outline',
  activity: 'time-outline',
  spaces: 'people-outline',
  budgets: 'wallet-outline',
} as const;

function LiquidGlassTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { colors } = useBudgetTheme();
  const insets = useSafeAreaInsets();

  const visibleRoutes = state.routes.filter(
    (route) => route.name !== 'settings' && route.name !== 'categories',
  );

  return (
    <View style={[styles.tabBarWrapper, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <BlurView intensity={80} tint="light" style={styles.glassBar}>
        {visibleRoutes.map((route) => {
          const focused = state.routes[state.index]?.key === route.key;
          const options = descriptors[route.key].options;
          const label = typeof options.title === 'string' ? options.title : route.name;
          const iconName = icons[route.name as keyof typeof icons] ?? 'ellipse-outline';

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          return (
            <Pressable key={route.key} onPress={onPress} style={styles.tabItem}>
              <View style={[styles.iconBubble, focused && { backgroundColor: colors.accentStrong }]}>
                <Ionicons
                  name={iconName}
                  size={20}
                  color={focused ? '#FFFFFF' : colors.textMuted}
                />
              </View>

              <Text
                style={[
                  styles.tabLabel,
                  { color: focused ? colors.accentStrong : colors.textMuted },
                ]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </BlurView>
    </View>
  );
}

export default function TabLayout() {
  return (
    <View style={styles.container}>
      <Tabs
        tabBar={(props) => <LiquidGlassTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          tabBarHideOnKeyboard: true,
        }}>
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="activity" options={{ title: 'Activity' }} />
        <Tabs.Screen name="spaces" options={{ title: 'Spaces' }} />
        <Tabs.Screen name="budgets" options={{ title: 'Budgets' }} />

        <Tabs.Screen name="settings" options={{ href: null }} />
        <Tabs.Screen name="categories" options={{ href: null }} />
      </Tabs>

      <AddExpenseSheet />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabBarWrapper: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 0,
  },
  glassBar: {
    height: 76,
    borderRadius: 38,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  iconBubble: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});