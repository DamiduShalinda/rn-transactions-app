import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Drawer } from 'expo-router/drawer';

import { useBudgetTheme } from '@/hooks/use-budget-theme';

export default function DrawerLayout() {
  const { colors } = useBudgetTheme();

  return (
    <Drawer
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerActiveTintColor: colors.accentStrong,
        drawerInactiveTintColor: colors.textSecondary,
        drawerStyle: {
          backgroundColor: colors.surface,
          width: 286,
        },
        drawerLabelStyle: {
          fontSize: 16,
          fontWeight: '600',
        },
      }}>
      <Drawer.Screen
        name="(tabs)"
        options={{
          headerShown: false,
          title: 'Home',
          drawerLabel: 'Home',
          drawerIcon: ({ color, size }) => <MaterialIcons name="home-filled" color={color} size={size} />,
        }}
      />
      <Drawer.Screen
        name="(tabs)/settings"
        options={{
          headerShown: false,
          title: 'Settings',
          drawerIcon: ({ color, size }) => <MaterialIcons name="settings" color={color} size={size} />,
        }}
      />
      <Drawer.Screen
        name="(tabs)/categories"
        options={{
          headerShown: false,
          title: 'Categories',
          drawerIcon: ({ color, size }) => <MaterialIcons name="category" color={color} size={size} />,
        }}
      />
    </Drawer>
  );
}
