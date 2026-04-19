import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { ThemedText } from '@/components/themed-text';
import { PARTNER_PERSON_ID, peopleQuery, SELF_PERSON_ID, updatePersonName } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

export default function SettingsPeopleScreen() {
  const router = useRouter();
  const { colors } = useBudgetTheme();
  const { data: people = [] } = useLiveQuery(peopleQuery());
  const selfName = people.find((person) => person.id === SELF_PERSON_ID)?.name ?? 'Me';
  const partnerName = people.find((person) => person.id === PARTNER_PERSON_ID)?.name ?? 'Partner';
  const [myName, setMyName] = useState(selfName);
  const [theirName, setTheirName] = useState(partnerName);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave() {
    try {
      setIsSaving(true);
      setError(null);
      await updatePersonName(SELF_PERSON_ID, myName);
      await updatePersonName(PARTNER_PERSON_ID, theirName);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save names.');
      setIsSaving(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView style={[styles.screen, { backgroundColor: colors.background }]} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MaterialIcons name="west" size={20} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.headerCopy}>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>People</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>Rename the two people used across couple mode.</ThemedText>
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={[styles.label, { color: colors.textMuted }]}>Your name</ThemedText>
          <TextInput
            value={myName}
            onChangeText={setMyName}
            placeholder="Me"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.surface, borderColor: colors.border }]}
          />
        </View>

        <View style={styles.section}>
          <ThemedText style={[styles.label, { color: colors.textMuted }]}>Partner name</ThemedText>
          <TextInput
            value={theirName}
            onChangeText={setTheirName}
            placeholder="Partner"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.surface, borderColor: colors.border }]}
          />
        </View>

        {error ? <ThemedText style={{ color: colors.danger }}>{error}</ThemedText> : null}

        <Pressable onPress={handleSave} disabled={isSaving} style={[styles.saveButton, { backgroundColor: colors.accent, borderColor: colors.accent }]}>
          <ThemedText style={styles.saveButtonText}>{isSaving ? 'Saving...' : 'Save names'}</ThemedText>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  content: { gap: 20, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 40 },
  header: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  backButton: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  headerCopy: { flex: 1, gap: 4 },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 14, lineHeight: 20 },
  section: { gap: 8 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  saveButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 52,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
