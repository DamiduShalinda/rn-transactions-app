import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts, Roboto_400Regular, Roboto_500Medium, Roboto_700Bold } from '@expo-google-fonts/roboto';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppPreferencesProvider } from '@/components/app-preferences-provider';
import { BottomSheetModalProvider } from '@/components/bottom-sheet';
import { budgetPalettes } from '@/constants/budget';
import { appPreferencesQuery } from '@/db';
import { useColorScheme } from '@/hooks/use-color-scheme';

export const unstable_settings = {
  anchor: '(drawer)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Roboto_400Regular,
    Roboto_500Medium,
    Roboto_700Bold,
  });
  const systemColorScheme = useColorScheme() ?? 'light';
  const { data = [] } = useLiveQuery(appPreferencesQuery());
  const themeMode = data[0]?.themeMode ?? 'system';
  const colorScheme = themeMode === 'system' ? systemColorScheme : themeMode;
  const palette = colorScheme === 'dark' ? budgetPalettes.dark : budgetPalettes.light;

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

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
              <Stack.Screen name="(drawer)" options={{ headerShown: false }} />
              <Stack.Screen name="settings-currency" options={{ headerShown: false, presentation: 'card' }} />
              <Stack.Screen name="settings-text-size" options={{ headerShown: false, presentation: 'card' }} />
              <Stack.Screen name="settings-people" options={{ headerShown: false, presentation: 'card' }} />
              <Stack.Screen name="library-backups" options={{ headerShown: false, presentation: 'card' }} />
              <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
            </Stack>
            <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
          </ThemeProvider>
        </BottomSheetModalProvider>
      </AppPreferencesProvider>
    </GestureHandlerRootView>
  );
}
