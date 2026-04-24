import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Stack, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { householdMembersQuery, setCurrentUserName, setPartnerName } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

export default function SettingsPeopleScreen() {
  const { colors } = useBudgetTheme();
  const { data: members = [] } = useLiveQuery(householdMembersQuery());

  const [meName, setMeName] = useState('Me');
  const [partnerName, setPartnerNameState] = useState('Partner');

  useEffect(() => {
    setMeName(members[0]?.name ?? 'Me');
    setPartnerNameState(members[1]?.name ?? 'Partner');
  }, [members]);

  async function save() {
    await setCurrentUserName(meName);
    await setPartnerName(partnerName);
    router.back();
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}> 
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.content}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MaterialIcons name="west" size={20} color={colors.textPrimary} />
          </Pressable>
          <View>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>People</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>Set names used for shared expenses</ThemedText>
          </View>
        </View>

        <Card>
          <View style={styles.field}>
            <ThemedText style={[styles.label, { color: colors.textSecondary }]}>Your name</ThemedText>
            <TextInput
              value={meName}
              onChangeText={setMeName}
              placeholder="Me"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
            />
          </View>

          <View style={styles.field}>
            <ThemedText style={[styles.label, { color: colors.textSecondary }]}>Partner name</ThemedText>
            <TextInput
              value={partnerName}
              onChangeText={setPartnerNameState}
              placeholder="Partner"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
            />
          </View>
        </Card>

        <Button label="Save" onPress={save} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: {
    flex: 1,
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
  field: {
    gap: 6,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 17,
    minHeight: 50,
    paddingHorizontal: 12,
  },
});
