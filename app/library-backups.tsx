import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Google from 'expo-auth-session/providers/google';
import * as Haptics from 'expo-haptics';
import { Stack, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import type { ComponentProps } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { exportBudgetData, importBudgetData, resetBudgetData } from '@/db';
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

export default function BackupsScreen() {
  const router = useRouter();
  const { colors } = useBudgetTheme();
  const isIOS = Platform.OS === 'ios';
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
      expiresAt: auth.expiresIn ? Date.now() + auth.expiresIn * 1000 : undefined,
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

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        style={[styles.screen, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {isIOS
              ? <IconSymbol name="arrow.left" size={16} color={colors.textPrimary} />
              : <MaterialIcons name="west" size={20} color={colors.textPrimary} />}
          </Pressable>
          <View style={styles.headerCopy}>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Backups</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>
              Keep a local export ready and connect Drive only when you need cloud recovery.
            </ThemedText>
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Local</ThemedText>
          <ThemedText style={[styles.statusText, { color: colors.textSecondary }]}>
            Export a backup before making major changes or moving to another device.
          </ThemedText>
          <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <ActionRow
              colors={colors}
              icon="ios-share"
              label="Export backup"
              subtitle="Share a full copy of your data"
              withDivider
              disabled={isBusy}
              onPress={() =>
                runAction(async () => {
                  const payload = await exportBudgetData();
                  await shareJsonFile('pocket-budget-export.json', payload);
                }, 'Export ready.')
              }
            />
            <ActionRow
              colors={colors}
              icon="file-upload"
              label="Import backup"
              subtitle="Restore data from a JSON file"
              withDivider
              disabled={isBusy}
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
            />
            <ActionRow
              colors={colors}
              icon="download"
              label="Download template"
              subtitle="Get a sample file for manual editing"
              disabled={isBusy}
              onPress={() =>
                runAction(async () => {
                  await shareJsonFile('pocket-budget-template.json', createTemplatePayload());
                }, 'Template ready.')
              }
            />
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Google Drive</ThemedText>
          <ThemedText style={[styles.statusText, { color: colors.textSecondary }]}>
            {hasDriveAuth ? 'Connected. Drive backup actions are available.' : 'Not connected. Sign in when you want cloud backup.'}
          </ThemedText>
          <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <ActionRow
              colors={colors}
              icon="login"
              label={hasDriveAuth ? 'Reconnect Google Drive' : 'Connect Google Drive'}
              subtitle={hasDriveAuth ? 'Refresh your Google session' : 'Sign in with your Google account'}
              withDivider={hasDriveAuth}
              disabled={isBusy || !request}
              onPress={() =>
                runAction(async () => {
                  assertDriveConfig(googleConfig);
                  await promptAsync();
                }, 'Google sign-in started.')
              }
            />
            {hasDriveAuth ? (
              <>
                <ActionRow
                  colors={colors}
                  icon="cloud-upload"
                  label="Back up to Drive"
                  subtitle="Upload the latest local data"
                  withDivider
                  disabled={isBusy}
                  onPress={() =>
                    runAction(async () => {
                      if (!googleSession) {
                        throw new Error('Connect Google Drive first.');
                      }

                      const payload = await exportBudgetData();
                      await uploadBackupToDrive(googleSession, payload);
                    }, 'Backup uploaded.')
                  }
                />
                <ActionRow
                  colors={colors}
                  icon="cloud-download"
                  label="Restore from Drive"
                  subtitle="Download the most recent Drive backup"
                  disabled={isBusy}
                  onPress={() =>
                    runAction(async () => {
                      if (!googleSession) {
                        throw new Error('Connect Google Drive first.');
                      }

                      const payload = await downloadBackupFromDrive(googleSession);
                      if (!payload) {
                        throw new Error('No Google Drive backup found.');
                      }

                      await importBudgetData(payload);
                      await writeBackupPreviewFile('pocket-budget-drive-restore.json', payload);
                    }, 'Backup restored.')
                  }
                />
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.danger }]}>Reset</ThemedText>
          <ThemedText style={[styles.statusText, { color: colors.textSecondary }]}>
            Use this only when you want to clear the app completely.
          </ThemedText>
          <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.danger }]}>
            <ActionRow
              colors={colors}
              icon="delete-forever"
              label="Reset all data"
              subtitle="Delete transactions, budget, categories, and preferences"
              danger
              disabled={isBusy}
              onPress={() => {
                setActionError(null);
                setMessage(null);
                setIsResetConfirmVisible(true);
              }}
            />
          </View>
        </View>

        {message ? <ThemedText style={{ color: colors.success }}>{message}</ThemedText> : null}
        {actionError ? <ThemedText style={{ color: colors.danger }}>{actionError}</ThemedText> : null}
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
          <View style={[styles.dialogCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {isIOS
              ? <IconSymbol name="exclamationmark.triangle.fill" size={22} color={colors.danger} />
              : <MaterialIcons name="warning-amber" size={24} color={colors.danger} />}
            <ThemedText style={[styles.dialogTitle, { color: colors.textPrimary }]}>Reset all data?</ThemedText>
            <ThemedText style={{ color: colors.textSecondary }}>This permanently removes your budget records and app preferences.</ThemedText>
            <View style={styles.dialogActions}>
              <Pressable
                onPress={() => setIsResetConfirmVisible(false)}
                disabled={isBusy}
                style={[styles.dialogButton, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <ThemedText style={{ color: colors.textPrimary }}>Cancel</ThemedText>
              </Pressable>
              <Pressable
                onPress={() =>
                  runAction(async () => {
                    await resetBudgetData();
                    setIsResetConfirmVisible(false);
                  }, 'All data removed.')
                }
                disabled={isBusy}
                style={[styles.dialogButton, { backgroundColor: colors.danger, borderColor: colors.danger }]}>
                <ThemedText style={styles.dangerText}>{isBusy ? 'Resetting...' : 'Reset'}</ThemedText>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function ActionRow({
  colors,
  danger = false,
  disabled = false,
  icon,
  label,
  onPress,
  subtitle,
  withDivider = false,
}: {
  colors: ReturnType<typeof useBudgetTheme>['colors'];
  danger?: boolean;
  disabled?: boolean;
  icon: ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  onPress: () => void;
  subtitle: string;
  withDivider?: boolean;
}) {
  const isIOS = Platform.OS === 'ios';
  const iconColor = danger ? colors.danger : colors.textMuted;
  const iosName =
    icon === 'ios-share' ? 'square.and.arrow.up.fill'
      : icon === 'file-upload' ? 'arrow.down.document.fill'
      : icon === 'download' ? 'arrow.down.document.fill'
      : icon === 'login' ? 'person.crop.circle.badge.checkmark'
      : icon === 'cloud-upload' ? 'icloud.and.arrow.up.fill'
      : icon === 'cloud-download' ? 'icloud.and.arrow.down.fill'
      : icon === 'delete-forever' ? 'trash.fill'
      : null;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.actionRow,
        withDivider && { borderBottomColor: colors.border, borderBottomWidth: 1 },
        disabled && styles.disabled,
      ]}>
      <View style={styles.actionLeft}>
        {isIOS && iosName
          ? <IconSymbol name={iosName} size={16} color={iconColor} />
          : <MaterialIcons name={icon} size={18} color={iconColor} />}
        <View style={styles.actionCopy}>
          <ThemedText style={[styles.actionTitle, { color: colors.textPrimary }]}>{label}</ThemedText>
          <ThemedText style={[styles.actionSubtitle, { color: colors.textSecondary }]}>{subtitle}</ThemedText>
        </View>
      </View>
      {isIOS
        ? <IconSymbol name="chevron.right" size={14} color={colors.textMuted} />
        : <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  content: {
    gap: 22,
    paddingHorizontal: Platform.OS === 'ios' ? 16 : 20,
    paddingTop: Platform.OS === 'ios' ? 10 : 18,
    paddingBottom: 40,
  },
  header: { alignItems: 'flex-start', flexDirection: 'row', gap: 12 },
  backButton: {
    alignItems: 'center',
    borderRadius: Platform.OS === 'ios' ? 10 : 12,
    borderWidth: 1,
    height: Platform.OS === 'ios' ? 34 : 42,
    justifyContent: 'center',
    width: Platform.OS === 'ios' ? 34 : 42,
  },
  headerCopy: { flex: 1, gap: 4 },
  title: {
    fontSize: Platform.OS === 'ios' ? 34 : 30,
    fontWeight: Platform.OS === 'ios' ? '700' : '800',
    letterSpacing: Platform.OS === 'ios' ? -0.35 : -0.7,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    maxWidth: 330,
  },
  section: { gap: 10 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  statusText: {
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 340,
  },
  group: {
    borderRadius: Platform.OS === 'ios' ? 14 : 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  actionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    minHeight: Platform.OS === 'ios' ? 58 : 64,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  actionLeft: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 12,
  },
  actionCopy: { flex: 1, gap: 3 },
  actionTitle: { fontSize: 16, fontWeight: '600' },
  actionSubtitle: { fontSize: 14, lineHeight: 20 },
  disabled: { opacity: 0.45 },
  modalOverlay: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  modalBackdrop: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  dialogCard: {
    borderRadius: Platform.OS === 'ios' ? 14 : 18,
    borderWidth: 1,
    gap: 12,
    padding: 18,
    width: '100%',
  },
  dialogTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'flex-end',
    marginTop: 6,
  },
  dialogButton: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 42,
    minWidth: 96,
    paddingHorizontal: 16,
  },
  dangerText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
