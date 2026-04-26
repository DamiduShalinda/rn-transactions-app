import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppPreferences } from '@/components/app-preferences-provider';
import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { textScaleLabels } from '@/constants/theme';
import type { TextScale } from '@/db/schema';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

const textScaleOptions: TextScale[] = ['smaller', 'small', 'medium', 'large', 'larger'];

const previewFontSizes: Record<TextScale, number> = {
  smaller: 12,
  small: 14,
  medium: 16,
  large: 18,
  larger: 21,
};

export default function SettingsTextSizeScreen() {
  const router = useRouter();
  const { colors } = useBudgetTheme();
  const isIOS = Platform.OS === 'ios';
  const { textScale, setTextScale } = useAppPreferences();
  const [pendingTextScale, setPendingTextScale] = useState<TextScale>(textScale);

  useEffect(() => {
    setPendingTextScale(textScale);
  }, [textScale]);

  const hasChanges = pendingTextScale !== textScale;

  async function handleConfirm() {
    if (!hasChanges) {
      return;
    }

    await setTextScale(pendingTextScale);
    await Haptics.selectionAsync();
    router.back();
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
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
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Text size</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>
              Choose the size used across the app.
            </ThemedText>
          </View>
        </View>

        <View style={[styles.optionGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {textScaleOptions.map((option, index) => {
            const isSelected = pendingTextScale === option;

            return (
              <Pressable
                key={option}
                onPress={() => setPendingTextScale(option)}
                style={[styles.optionRow, index < textScaleOptions.length - 1 && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
                <View style={styles.optionCopy}>
                  <ThemedText style={[styles.optionTitle, { color: colors.textPrimary }]}>{textScaleLabels[option]}</ThemedText>
                  <ThemedText
                    style={[
                      styles.optionPreview,
                      {
                        color: isSelected ? colors.textPrimary : colors.textSecondary,
                        fontSize: previewFontSizes[option],
                        lineHeight: previewFontSizes[option] + 6,
                      },
                    ]}>
                    Coffee with Maya at 8:30 AM
                  </ThemedText>
                </View>
                {isIOS
                  ? <IconSymbol name={isSelected ? 'largecircle.fill.circle' : 'radio'} size={18} color={isSelected ? colors.textPrimary : colors.textMuted} />
                  : (
                    <MaterialIcons
                      name={isSelected ? 'radio-button-checked' : 'radio-button-unchecked'}
                      size={20}
                      color={isSelected ? colors.textPrimary : colors.textMuted}
                    />
                  )}
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.previewPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ThemedText style={[styles.previewLabel, { color: colors.textMuted }]}>Preview</ThemedText>
          <View style={[styles.previewRow, { borderBottomColor: colors.border }]}>
            <View style={styles.previewCopy}>
              <ThemedText
                style={[
                  styles.previewTitle,
                  { color: colors.textPrimary, fontSize: previewFontSizes[pendingTextScale] + 1, lineHeight: previewFontSizes[pendingTextScale] + 7 },
                ]}>
                Groceries
              </ThemedText>
              <ThemedText
                style={[
                  styles.previewMeta,
                  { color: colors.textSecondary, fontSize: previewFontSizes[pendingTextScale] - 2, lineHeight: previewFontSizes[pendingTextScale] + 4 },
                ]}>
                Today, 5:42 PM
              </ThemedText>
            </View>
            <ThemedText
              style={[
                styles.previewAmount,
                { color: colors.textPrimary, fontSize: previewFontSizes[pendingTextScale] + 1, lineHeight: previewFontSizes[pendingTextScale] + 7 },
              ]}>
              - LKR 12,400
            </ThemedText>
          </View>
          <ThemedText style={[styles.previewFootnote, { color: colors.textSecondary }]}>
            This preview uses the current app typography scale so you can judge readability before leaving.
          </ThemedText>
        </View>

        <Pressable
          onPress={handleConfirm}
          disabled={!hasChanges}
          style={[
            styles.confirmButton,
            { backgroundColor: hasChanges ? colors.primaryButton : colors.surface, borderColor: hasChanges ? colors.primaryButton : colors.border },
            !hasChanges && styles.confirmButtonDisabled,
          ]}>
          <ThemedText style={[styles.confirmButtonText, { color: hasChanges ? '#FFFFFF' : colors.textMuted }]}>
            Confirm text size
          </ThemedText>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  content: {
    gap: 20,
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
  subtitle: { fontSize: 15, lineHeight: 22, maxWidth: 320 },
  optionGroup: {
    borderRadius: Platform.OS === 'ios' ? 14 : 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  optionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    minHeight: Platform.OS === 'ios' ? 64 : 72,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  optionCopy: { flex: 1, gap: 3 },
  optionTitle: { fontSize: 16, fontWeight: '600' },
  optionPreview: { maxWidth: 240 },
  previewPanel: {
    borderRadius: Platform.OS === 'ios' ? 14 : 18,
    borderWidth: 1,
    gap: 12,
    padding: 14,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  previewRow: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    paddingBottom: 12,
  },
  previewCopy: { flex: 1, gap: 2 },
  previewTitle: { fontSize: 17, fontWeight: '600' },
  previewMeta: { fontSize: 14 },
  previewAmount: { fontSize: 17, fontWeight: '700' },
  previewFootnote: { fontSize: 14, lineHeight: 20 },
  confirmButton: {
    alignItems: 'center',
    borderRadius: Platform.OS === 'ios' ? 12 : 14,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
  },
  confirmButtonDisabled: {
    opacity: 0.7,
  },
  confirmButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
