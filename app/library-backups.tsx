import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Stack, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

export default function LibraryBackupsScreen() {
  const { colors } = useBudgetTheme();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}> 
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MaterialIcons name="west" size={20} color={colors.textPrimary} />
          </Pressable>
          <View>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Backups</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>Local-first backup tools</ThemedText>
          </View>
        </View>

        <Card>
          <ThemedText style={[styles.cardTitle, { color: colors.textPrimary }]}>Backup flow</ThemedText>
          <ThemedText style={[styles.cardBody, { color: colors.textSecondary }]}>Use this section to export or import data in the next iteration. For v1, expense tracking and budgets are fully local and ready for daily use.</ThemedText>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: {
    gap: 14,
    padding: 16,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  backButton: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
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
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  cardBody: {
    fontSize: 16,
    lineHeight: 24,
  },
});
