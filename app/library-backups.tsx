import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';
import { db, exportBudgetData, importBudgetData } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import migrations from '@/drizzle/migrations';
import { createTemplatePayload, pickJsonFile, readPickedJson, shareJsonFile } from '@/lib/backup';

export default function LibraryBackupsScreen() {
  const router = useRouter();
  const { colors, isDark } = useBudgetTheme();
  const { success, error } = useMigrations(db, migrations);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function runAction(action: () => Promise<void>, successMessage: string) {
    try {
      setIsBusy(true);
      setActionError(null);
      setMessage(null);
      await action();
      setMessage(successMessage);
      await Haptics.selectionAsync();
    } catch (actionFailure) {
      setActionError(actionFailure instanceof Error ? actionFailure.message : 'The action could not be completed.');
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView style={[styles.screen, { backgroundColor: colors.background }]} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MaterialIcons name="west" size={18} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.headerCopy}>
            <ThemedText style={[styles.eyebrow, { color: colors.accentStrong }]}>Library</ThemedText>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Backups</ThemedText>
          </View>
        </View>

        <View style={[styles.featureCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
          <ThemedText style={[styles.cardEyebrow, { color: colors.textMuted }]}>Archive</ThemedText>
          <ThemedText style={[styles.featureTitle, { color: colors.textPrimary }]}>
            Move the ledger in or out without crowding the main settings page.
          </ThemedText>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              shadowColor: colors.shadow,
              shadowOpacity: isDark ? 0.18 : 0.08,
            },
          ]}>
          <Pressable
            onPress={() =>
              runAction(async () => {
                const payload = await exportBudgetData();
                await shareJsonFile('pocket-budget-export.json', payload);
              }, 'Export ready to share.')
            }
            disabled={!success || isBusy}
            style={[styles.actionButton, { backgroundColor: colors.accent }, (!success || isBusy) && styles.disabled]}>
            <MaterialIcons name="ios-share" size={16} color="#FFFFFF" />
            <ThemedText style={styles.primaryButtonText}>Export ledger</ThemedText>
          </Pressable>

          <Pressable
            onPress={() =>
              runAction(async () => {
                const asset = await pickJsonFile();
                if (!asset) {
                  return;
                }
                const payload = await readPickedJson(asset.uri);
                await importBudgetData(payload);
              }, 'Import completed.')
            }
            disabled={!success || isBusy}
            style={[styles.secondaryButton, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }, (!success || isBusy) && styles.disabled]}>
            <MaterialIcons name="file-upload" size={16} color={colors.textPrimary} />
            <ThemedText style={[styles.secondaryButtonText, { color: colors.textPrimary }]}>Import backup</ThemedText>
          </Pressable>

          <Pressable
            onPress={() =>
              runAction(async () => {
                await shareJsonFile('pocket-budget-template.json', createTemplatePayload());
              }, 'Template ready to share.')
            }
            disabled={isBusy}
            style={[styles.secondaryButton, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }, isBusy && styles.disabled]}>
            <MaterialIcons name="download" size={16} color={colors.textPrimary} />
            <ThemedText style={[styles.secondaryButtonText, { color: colors.textPrimary }]}>Download template</ThemedText>
          </Pressable>
        </View>

        {message ? <ThemedText style={{ color: colors.success }}>{message}</ThemedText> : null}
        {actionError ? <ThemedText style={{ color: colors.danger }}>{actionError}</ThemedText> : null}
        {error ? <ThemedText style={{ color: colors.danger }}>Migration error: {error.message}</ThemedText> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  content: { gap: 16, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 40 },
  header: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  backButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  headerCopy: { gap: 2 },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 34,
    lineHeight: 38,
  },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  featureCard: {
    borderRadius: 26,
    borderWidth: 1,
    gap: 8,
    padding: 18,
  },
  featureTitle: {
    fontFamily: Fonts.serif,
    fontSize: 26,
    lineHeight: 31,
  },
  card: {
    borderRadius: 26,
    borderWidth: 1,
    gap: 10,
    padding: 18,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
  },
  actionButton: {
    alignItems: 'center',
    borderRadius: 18,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
  },
  secondaryButton: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
  },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '700' },
  secondaryButtonText: { fontWeight: '600' },
  disabled: { opacity: 0.45 },
});
