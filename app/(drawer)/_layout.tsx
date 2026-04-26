import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { usePathname, useRouter } from 'expo-router';
import { Drawer } from 'expo-router/drawer';
import { DrawerContentScrollView, DrawerItem, type DrawerContentComponentProps } from '@react-navigation/drawer';

import { typography } from '@/constants/typography';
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
          ...typography.bodyStrong,
        },
      }}
      drawerContent={(props) => <AppDrawerContent {...props} />}>
      <Drawer.Screen
        name="(tabs)"
        options={{
          headerShown: false,
          title: 'Home',
          drawerLabel: 'Home',
          drawerIcon: ({ color, size }) => <MaterialIcons name="home-filled" color={color} size={size} />,
        }}
      />
    </Drawer>
  );
}

function AppDrawerContent(props: DrawerContentComponentProps) {
  const { colors } = useBudgetTheme();
  const router = useRouter();
  const pathname = usePathname();

  const isHome = pathname === '/' || pathname.startsWith('/activity') || pathname.startsWith('/spaces') || pathname.startsWith('/budgets');
  const isSettings = pathname.startsWith('/settings');
  const isCategories = pathname.startsWith('/categories');

  function openRoute(route: '/' | '/settings' | '/categories') {
    props.navigation.closeDrawer();
    router.push(route);
  }

  return (
    <DrawerContentScrollView
      {...props}
      contentContainerStyle={{ paddingTop: 8 }}
      style={{ backgroundColor: colors.surface }}>
      <DrawerItem
        label="Home"
        focused={isHome}
        activeTintColor={colors.accentStrong}
        inactiveTintColor={colors.textSecondary}
        icon={({ color, size }) => <MaterialIcons name="home-filled" color={color} size={size} />}
        onPress={() => openRoute('/')}
      />
      <DrawerItem
        label="Settings"
        focused={isSettings}
        activeTintColor={colors.accentStrong}
        inactiveTintColor={colors.textSecondary}
        icon={({ color, size }) => <MaterialIcons name="settings" color={color} size={size} />}
        onPress={() => openRoute('/settings')}
      />
      <DrawerItem
        label="Categories"
        focused={isCategories}
        activeTintColor={colors.accentStrong}
        inactiveTintColor={colors.textSecondary}
        icon={({ color, size }) => <MaterialIcons name="category" color={color} size={size} />}
        onPress={() => openRoute('/categories')}
      />
    </DrawerContentScrollView>
  );
}
