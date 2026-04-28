import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Stack, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppPreferences } from '@/components/app-preferences-provider';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { DrawerMenuButton } from '@/components/ui/drawer-menu-button';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

const settingsItems = [
  { label: 'Text size', path: '/settings-text-size' as const },
  { label: 'Currency', path: '/settings-currency' as const },
  { label: 'People', path: '/settings-people' as const },
  { label: 'Backups', path: '/library-backups' as const },
] as const;

export default function SettingsScreen() {
  const { colors } = useBudgetTheme();
  const { themeMode, setThemeMode } = useAppPreferences();
  const isDarkMode = themeMode === 'dark';

  async function handleThemeToggle(nextValue: boolean) {
    await setThemeMode(nextValue ? 'dark' : 'light');
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}> 
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}> 
          <DrawerMenuButton />
          <View>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Settings</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>Preferences and backup controls</ThemedText>
          </View>
        </View>

        <Card>
          <View style={styles.row}>
            <View style={styles.themeCopy}>
              <ThemedText style={[styles.rowLabel, { color: colors.textPrimary }]}>Dark mode</ThemedText>
              <ThemedText style={[styles.rowDescription, { color: colors.textSecondary }]}>
                Switch between light and dark appearance
              </ThemedText>
            </View>
            <Switch
              value={isDarkMode}
              onValueChange={handleThemeToggle}
              thumbColor="#FFFFFF"
              trackColor={{ false: colors.border, true: colors.primaryButton }}
            />
          </View>
        </Card>

        <Card>
          {settingsItems.map((item, index) => (
            <Pressable
              key={item.path}
              onPress={() => router.push(item.path)}
              style={[styles.row, index < settingsItems.length - 1 && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}> 
              <ThemedText style={[styles.rowLabel, { color: colors.textPrimary }]}>{item.label}</ThemedText>
              <MaterialIcons name="chevron-right" size={22} color={colors.textMuted} />
            </Pressable>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    gap: 14,
    padding: 16,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '500',
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 58,
  },
  rowLabel: {
    fontSize: 17,
    fontWeight: '600',
  },
  rowDescription: {
    fontSize: 14,
    marginTop: 2,
  },
  themeCopy: {
    flex: 1,
    paddingRight: 12,
  },
});
