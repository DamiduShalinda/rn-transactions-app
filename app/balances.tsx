import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { balanceBetweenPeopleQuery } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';

export default function BalancesScreen() {
  const router = useRouter();
  const { colors } = useBudgetTheme();
  const { formatMoney } = useCurrencyFormatter();
  const [balance, setBalance] = useState({
    selfOwesPartnerCents: 0,
    partnerOwesSelfCents: 0,
    netCents: 0,
  });

  useEffect(() => {
    let isMounted = true;

    balanceBetweenPeopleQuery().then((nextBalance) => {
      if (isMounted) {
        setBalance(nextBalance);
      }
    }).catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView style={[styles.screen, { backgroundColor: colors.background }]} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MaterialIcons name="west" size={20} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.headerCopy}>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Balances</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>Couple mode net position based on shared transactions and open loans.</ThemedText>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ThemedText style={[styles.label, { color: colors.textSecondary }]}>She owes me</ThemedText>
          <ThemedText style={[styles.value, { color: colors.textPrimary }]}>{formatMoney(balance.partnerOwesSelfCents)}</ThemedText>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ThemedText style={[styles.label, { color: colors.textSecondary }]}>I owe her</ThemedText>
          <ThemedText style={[styles.value, { color: colors.textPrimary }]}>{formatMoney(balance.selfOwesPartnerCents)}</ThemedText>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ThemedText style={[styles.label, { color: colors.textSecondary }]}>Net balance</ThemedText>
          <ThemedText style={[styles.value, { color: colors.textPrimary }]}>{formatMoney(Math.abs(balance.netCents))}</ThemedText>
          <ThemedText style={[styles.meta, { color: colors.textSecondary }]}>
            {balance.netCents >= 0 ? 'Net: she owes me' : 'Net: I owe her'}
          </ThemedText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  content: { gap: 16, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 40 },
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
  card: {
    borderRadius: 18,
    borderWidth: 1,
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  label: { fontSize: 13, fontWeight: '700' },
  value: { fontSize: 28, fontWeight: '800', letterSpacing: -0.4 },
  meta: { fontSize: 13, fontWeight: '600' },
});
