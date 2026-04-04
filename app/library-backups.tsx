import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import * as Google from 'expo-auth-session/providers/google';
import * as Haptics from 'expo-haptics';
import { Stack, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';
import { db, exportBudgetData, importBudgetData, resetBudgetData } from '@/db';
import migrations from '@/drizzle/migrations';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { createTemplatePayload, pickJsonFile, readPickedJson, shareJsonFile } from '@/lib/backup';
import {
  assertDriveConfig,
  downloadBackupFromDrive,
  getDriveScope,
  getGoogleDriveConfig,
  uploadBackupToDrive,
  writeBackupPreviewFile,
  type GoogleUserSession,
} from '@/lib/google-drive';

WebBrowser.maybeCompleteAuthSession();

export default function LibraryBackupsScreen() {
  const router = useRouter();
  const { colors, isDark } = useBudgetTheme();
  const { success, error } = useMigrations(db, migrations);
  const googleConfig = useMemo(() => getGoogleDriveConfig(), []);
  const [request, response, promptAsync] = Google.useAuthRequest({
    iosClientId: googleConfig.iosClientId,
    androidClientId: googleConfig.androidClientId,
    webClientId: googleConfig.webClientId,
    clientId: googleConfig.clientId,
    scopes: [getDriveScope(), 'profile', 'email'],
  });
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [googleSession, setGoogleSession] = useState<GoogleUserSession | null>(null);
  const [isResetConfirmVisible, setIsResetConfirmVisible] = useState(false);

  useEffect(() => {
    if (response?.type !== 'success') {
      return;
    }

    const auth = response.authentication;
    const token = auth?.accessToken;
    if (!token) {
      setActionError('Google sign-in did not return an access token.');
      return;
    }

    setGoogleSession({
      accessToken: token,
      expiresAt: auth.expiresIn
        ? Date.now() + auth.expiresIn * 1000
        : undefined,
    });
    setMessage('Google account connected.');
  }, [response]);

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

  const hasDriveAuth = googleSession !== null;
  const driveStatusLabel = hasDriveAuth ? 'Connected' : 'Sign in required';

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

        <View style={styles.featureCard}>
          <ThemedText style={[styles.featureTitle, { color: colors.textPrimary }]}>
            Export, restore, and sync from one place.
          </ThemedText>
        </View>

        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              shadowColor: colors.shadow,
              shadowOpacity: isDark ? 0.18 : 0.08,
            },
          ]}>
          <View style={[styles.heroAccent, { backgroundColor: colors.accentStrong }]} />
          <View style={styles.heroCopy}>
            <ThemedText style={[styles.cardEyebrow, { color: colors.textMuted }]}>Primary action</ThemedText>
            <ThemedText style={[styles.heroTitle, { color: colors.textPrimary }]}>Export the current ledger.</ThemedText>
          </View>
          <Pressable
            onPress={() =>
              runAction(async () => {
                const payload = await exportBudgetData();
                await shareJsonFile('pocket-budget-export.json', payload);
              }, 'Export ready to share.')
            }
            disabled={!success || isBusy}
            accessibilityRole="button"
            style={[styles.heroButton, { backgroundColor: colors.accent }, (!success || isBusy) && styles.disabled]}>
            <MaterialIcons name="ios-share" size={18} color="#FFFFFF" />
            <ThemedText style={styles.primaryButtonText}>Export ledger</ThemedText>
            <MaterialIcons name="north-east" size={18} color="#FFFFFF" />
          </Pressable>
        </View>

        <View
          style={[
            styles.sectionCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              shadowColor: colors.shadow,
              shadowOpacity: isDark ? 0.16 : 0.07,
            },
          ]}>
          <View style={styles.sectionIntro}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Files on this device</ThemedText>
          </View>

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
            accessibilityRole="button"
            style={[styles.menuCard, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }, (!success || isBusy) && styles.disabled]}>
            <View style={[styles.menuAccent, { backgroundColor: colors.accent }]} />
            <View style={styles.menuCopy}>
              <ThemedText style={[styles.cardEyebrow, { color: colors.textMuted }]}>Import</ThemedText>
              <ThemedText style={[styles.menuTitle, { color: colors.textPrimary }]}>Import backup</ThemedText>
            </View>
            <MaterialIcons name="file-upload" size={18} color={colors.accentStrong} />
          </Pressable>

          <Pressable
            onPress={() =>
              runAction(async () => {
                await shareJsonFile('pocket-budget-template.json', createTemplatePayload());
              }, 'Template ready to share.')
            }
            disabled={isBusy}
            accessibilityRole="button"
            style={[styles.menuCard, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }, isBusy && styles.disabled]}>
            <View style={[styles.menuAccent, { backgroundColor: colors.success }]} />
            <View style={styles.menuCopy}>
              <ThemedText style={[styles.cardEyebrow, { color: colors.textMuted }]}>Template</ThemedText>
              <ThemedText style={[styles.menuTitle, { color: colors.textPrimary }]}>Download template</ThemedText>
            </View>
            <MaterialIcons name="download" size={18} color={colors.accentStrong} />
          </Pressable>
        </View>

        <View
          style={[
            styles.sectionCard,
            {
              backgroundColor: colors.surfaceRaised,
              borderColor: colors.border,
            },
          ]}>
          <View style={styles.sectionIntro}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Google Drive</ThemedText>
          </View>

          <Pressable
            onPress={() =>
              runAction(async () => {
                assertDriveConfig(googleConfig);
                await promptAsync();
              }, 'Google sign-in started.')
            }
            disabled={!success || isBusy || !request}
            accessibilityRole="button"
            style={[styles.menuCard, { backgroundColor: colors.surface, borderColor: colors.border }, (!success || isBusy || !request) && styles.disabled]}>
            <View style={[styles.menuAccent, { backgroundColor: hasDriveAuth ? colors.success : colors.warning }]} />
            <View style={styles.menuCopy}>
              <ThemedText style={[styles.cardEyebrow, { color: colors.textMuted }]}>Account</ThemedText>
              <ThemedText style={[styles.menuTitle, { color: colors.textPrimary }]}>
                {hasDriveAuth ? 'Reconnect Google Drive' : 'Sign in with Google'}
              </ThemedText>
            </View>
            <ThemedText style={[styles.menuBadge, { color: hasDriveAuth ? colors.success : colors.warning }]}>
              {driveStatusLabel}
            </ThemedText>
          </Pressable>

          <View style={styles.gridRow}>
            <Pressable
              onPress={() =>
                runAction(async () => {
                  if (!googleSession) {
                    throw new Error('Sign in with Google first.');
                  }

                  const payload = await exportBudgetData();
                  await uploadBackupToDrive(googleSession, payload);
                }, 'Backup uploaded to Google Drive.')
              }
              disabled={!success || isBusy || !googleSession}
              accessibilityRole="button"
              style={[styles.gridCard, { backgroundColor: colors.surface, borderColor: colors.border }, (!success || isBusy || !googleSession) && styles.disabled]}>
              <MaterialIcons name="cloud-upload" size={18} color={colors.textPrimary} />
              <ThemedText style={[styles.gridTitle, { color: colors.textPrimary }]}>Back up</ThemedText>
              <ThemedText style={[styles.gridBody, { color: colors.textSecondary }]}>Push the current ledger to Drive.</ThemedText>
            </Pressable>

            <Pressable
              onPress={() =>
                runAction(async () => {
                  if (!googleSession) {
                    throw new Error('Sign in with Google first.');
                  }

                  const payload = await downloadBackupFromDrive(googleSession);
                  if (!payload) {
                    throw new Error('No Google Drive backup found.');
                  }

                  await importBudgetData(payload);
                  await writeBackupPreviewFile('pocket-budget-drive-restore.json', payload);
                }, 'Backup restored from Google Drive.')
              }
              disabled={!success || isBusy || !googleSession}
              accessibilityRole="button"
              style={[styles.gridCard, { backgroundColor: colors.surface, borderColor: colors.border }, (!success || isBusy || !googleSession) && styles.disabled]}>
              <MaterialIcons name="cloud-download" size={18} color={colors.textPrimary} />
              <ThemedText style={[styles.gridTitle, { color: colors.textPrimary }]}>Restore</ThemedText>
              <ThemedText style={[styles.gridBody, { color: colors.textSecondary }]}>Replace local data from Drive.</ThemedText>
            </Pressable>
          </View>

          <Pressable
            onPress={() =>
              runAction(async () => {
                if (!googleSession) {
                  throw new Error('Sign in with Google first.');
                }

                const payload = await exportBudgetData();
                await uploadBackupToDrive(googleSession, payload);
              }, 'Drive sync completed.')
            }
            disabled={!success || isBusy || !googleSession}
            accessibilityRole="button"
            style={[styles.menuCard, { backgroundColor: colors.surface, borderColor: colors.border }, (!success || isBusy || !googleSession) && styles.disabled]}>
            <View style={[styles.menuAccent, { backgroundColor: colors.accentStrong }]} />
            <View style={styles.menuCopy}>
              <ThemedText style={[styles.cardEyebrow, { color: colors.textMuted }]}>Sync</ThemedText>
              <ThemedText style={[styles.menuTitle, { color: colors.textPrimary }]}>Sync now</ThemedText>
            </View>
            <MaterialIcons name="sync" size={18} color={colors.accentStrong} />
          </Pressable>
        </View>

        <View style={[styles.dangerCard, { backgroundColor: colors.surface, borderColor: colors.danger }]}>
          <View style={styles.sectionIntro}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Danger zone</ThemedText>
          </View>

          <Pressable
            onPress={() => {
              setActionError(null);
              setMessage(null);
              setIsResetConfirmVisible(true);
            }}
            disabled={!success || isBusy}
            accessibilityRole="button"
            style={[styles.dangerAction, { backgroundColor: colors.surfaceRaised, borderColor: colors.danger }, (!success || isBusy) && styles.disabled]}>
            <View style={[styles.menuAccent, { backgroundColor: colors.danger }]} />
            <View style={styles.menuCopy}>
              <ThemedText style={[styles.cardEyebrow, { color: colors.textMuted }]}>Destructive</ThemedText>
              <ThemedText style={[styles.menuTitle, { color: colors.textPrimary }]}>Reset database</ThemedText>
            </View>
            <MaterialIcons name="delete-forever" size={18} color={colors.danger} />
          </Pressable>
        </View>

        {message ? <ThemedText style={{ color: colors.success }}>{message}</ThemedText> : null}
        {actionError ? <ThemedText style={{ color: colors.danger }}>{actionError}</ThemedText> : null}
        {error ? <ThemedText style={{ color: colors.danger }}>Migration error: {error.message}</ThemedText> : null}
      </ScrollView>

      <Modal
        animationType="fade"
        transparent
        visible={isResetConfirmVisible}
        onRequestClose={() => {
          if (!isBusy) {
            setIsResetConfirmVisible(false);
          }
        }}>
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => {
              if (!isBusy) {
                setIsResetConfirmVisible(false);
              }
            }}
          />
          <View
            style={[
              styles.dialogCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                shadowColor: colors.shadow,
              },
            ]}>
            <View style={[styles.dialogIconWrap, { backgroundColor: colors.surfaceRaised }]}>
              <MaterialIcons name="warning-amber" size={22} color={colors.danger} />
            </View>
            <ThemedText style={[styles.confirmTitle, { color: colors.textPrimary }]}>Reset the local database?</ThemedText>
            <ThemedText style={[styles.confirmBody, { color: colors.textSecondary }]}>
              This removes all transactions, custom categories, and budget settings from this device.
            </ThemedText>

            <View style={styles.confirmActions}>
              <Pressable
                onPress={() => setIsResetConfirmVisible(false)}
                disabled={isBusy}
                style={[
                  styles.confirmSecondaryButton,
                  { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
                  isBusy && styles.disabled,
                ]}>
                <ThemedText style={[styles.secondaryButtonText, { color: colors.textPrimary }]}>Cancel</ThemedText>
              </Pressable>

              <Pressable
                onPress={() =>
                  runAction(async () => {
                    await resetBudgetData();
                    setIsResetConfirmVisible(false);
                  }, 'Database reset completed.')
                }
                disabled={!success || isBusy}
                style={[
                  styles.confirmDangerButton,
                  { backgroundColor: colors.danger },
                  (!success || isBusy) && styles.disabled,
                ]}>
                <ThemedText style={styles.primaryButtonText}>Confirm reset</ThemedText>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  content: { gap: 14, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 28 },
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
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 29,
    lineHeight: 33,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statusCard: {
    borderRadius: 22,
    borderWidth: 1,
    flex: 1,
    gap: 6,
    minHeight: 92,
    padding: 16,
  },
  statusValue: {
    fontFamily: Fonts.serif,
    fontSize: 19,
    lineHeight: 23,
  },
  cardEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  featureCard: {
    gap: 6,
    padding: 16,
  },
  featureTitle: {
    fontFamily: Fonts.serif,
    fontSize: 21,
    lineHeight: 25,
  },
  heroCard: {
    borderRadius: 26,
    borderWidth: 1,
    gap: 14,
    overflow: 'visible',
    padding: 16,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
  },
  heroAccent: {
    borderBottomLeftRadius: 16,
    height: 22,
    position: 'absolute',
    right: -18,
    top: 0,
    width: 86,
  },
  heroCopy: {
    gap: 6,
  },
  heroTitle: {
    fontFamily: Fonts.serif,
    fontSize: 25,
    lineHeight: 29,
  },
  heroButton: {
    alignItems: 'center',
    borderRadius: 18,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    minHeight: 54,
    paddingHorizontal: 18,
  },
  sectionCard: {
    borderRadius: 26,
    borderWidth: 1,
    gap: 10,
    padding: 16,
  },
  sectionIntro: {
    gap: 2,
  },
  sectionTitle: {
    fontFamily: Fonts.serif,
    fontSize: 22,
    lineHeight: 26,
  },
  menuCard: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 74,
    padding: 14,
  },
  menuAccent: {
    alignSelf: 'stretch',
    borderRadius: 999,
    width: 4,
  },
  menuCopy: {
    flex: 1,
    gap: 4,
  },
  menuTitle: {
    fontFamily: Fonts.serif,
    fontSize: 18,
    lineHeight: 22,
  },
  menuBadge: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  gridCard: {
    borderRadius: 22,
    borderWidth: 1,
    flex: 1,
    gap: 6,
    minHeight: 108,
    padding: 14,
  },
  gridTitle: {
    fontFamily: Fonts.serif,
    fontSize: 18,
    lineHeight: 22,
  },
  gridBody: {
    fontSize: 12,
    lineHeight: 18,
  },
  dangerCard: {
    borderRadius: 26,
    borderWidth: 1,
    gap: 10,
    padding: 16,
  },
  dangerAction: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 74,
    padding: 14,
  },
  modalOverlay: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(19, 16, 12, 0.42)',
  },
  dialogCard: {
    borderRadius: 24,
    borderWidth: 1,
    gap: 14,
    maxWidth: 420,
    padding: 20,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 28,
    width: '100%',
  },
  dialogIconWrap: {
    alignItems: 'center',
    borderRadius: 999,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  confirmTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  confirmBody: {
    fontSize: 13,
    lineHeight: 18,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
  },
  confirmSecondaryButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 14,
  },
  confirmDangerButton: {
    alignItems: 'center',
    borderRadius: 16,
    flex: 1,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 14,
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  secondaryButtonText: { fontSize: 13, fontWeight: '600' },
  disabled: { opacity: 0.45 },
});
