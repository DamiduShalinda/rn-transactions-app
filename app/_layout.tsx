import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppPreferencesProvider } from '@/components/app-preferences-provider';
import { BottomSheetModalProvider } from '@/components/bottom-sheet';
import { budgetPalettes } from '@/constants/budget';
import { appPreferencesQuery } from '@/db';
import { useColorScheme } from '@/hooks/use-color-scheme';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const systemColorScheme = useColorScheme() ?? 'light';
  const { data = [] } = useLiveQuery(appPreferencesQuery());
  const themeMode = data[0]?.themeMode ?? 'system';
  const colorScheme = themeMode === 'system' ? systemColorScheme : themeMode;
  const palette = colorScheme === 'dark' ? budgetPalettes.dark : budgetPalettes.light;

  const theme = colorScheme === 'dark'
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: palette.background,
          card: palette.surface,
          border: palette.border,
          primary: palette.accent,
          text: palette.textPrimary,
          notification: palette.danger,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: palette.background,
          card: palette.surface,
          border: palette.border,
          primary: palette.accent,
          text: palette.textPrimary,
          notification: palette.danger,
        },
      };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppPreferencesProvider>
        <BottomSheetModalProvider>
          <ThemeProvider value={theme}>
            <Stack>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="add-transaction"
                options={{
                  animation: 'slide_from_right',
                  headerShown: false,
                  presentation: 'card',
                }}
              />
              <Stack.Screen
                name="transactions/[id]"
                options={{
                  animation: 'slide_from_right',
                  headerShown: false,
                  presentation: 'card',
                }}
              />
              <Stack.Screen
                name="balances"
                options={{
                  animation: 'slide_from_right',
                  headerShown: false,
                  presentation: 'card',
                }}
              />
              <Stack.Screen
                name="settings-people"
                options={{
                  animation: 'slide_from_right',
                  headerShown: false,
                  presentation: 'card',
                }}
              />
              <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
            </Stack>
            <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
          </ThemeProvider>
        </BottomSheetModalProvider>
      </AppPreferencesProvider>
    </GestureHandlerRootView>
  );
}
