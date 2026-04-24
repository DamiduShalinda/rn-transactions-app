import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AddGroupSheet } from '@/components/add-group-sheet';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DrawerMenuButton } from '@/components/ui/drawer-menu-button';
import { groupsQuery, getGroupBalanceSummary, getTotalSpentInSpace, spaceMembersQuery } from '@/db';
import { useAddExpenseStore } from '@/features/expenses/store';
import { useGroupsStore } from '@/features/groups/store';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';

export default function GroupsScreen() {
  const { colors } = useBudgetTheme();
  const { formatMoney } = useCurrencyFormatter();
  const openAddExpense = useAddExpenseStore((state) => state.open);
  const { selectedGroupId, setSelectedGroupId } = useGroupsStore();

  const { data: groups = [] } = useLiveQuery(groupsQuery());
  const [spentMap, setSpentMap] = useState<Record<string, number>>({});
  const [balanceMap, setBalanceMap] = useState<Record<string, number>>({});
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [addGroupVisible, setAddGroupVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const entries = await Promise.all(
        groups.map(async (group) => {
          const spent = await getTotalSpentInSpace(group.id);
          const balance = await getGroupBalanceSummary(group.id);
          return { groupId: group.id, spent, balance };
        }),
      );

      if (!cancelled) {
        setSpentMap(Object.fromEntries(entries.map((entry) => [entry.groupId, entry.spent])));
        setBalanceMap(Object.fromEntries(entries.map((entry) => [entry.groupId, entry.balance])));
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [groups]);

  const selectedGroup = useMemo(
    () => groups.find((group) => group.id === selectedGroupId) ?? null,
    [groups, selectedGroupId],
  );

  const { data: selectedMembers = [] } = useLiveQuery(spaceMembersQuery(selectedGroupId ?? '__none__'));

  function balanceText(value: number) {
    if (value > 0) {
      return `You get Rs. ${(value / 100).toLocaleString('en-US')}`;
    }
    if (value < 0) {
      return `You owe Rs. ${Math.abs(value / 100).toLocaleString('en-US')}`;
    }
    return 'All settled up';
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <View style={styles.header}>
          <DrawerMenuButton />
          <View>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Groups</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>Trips, couples, roommates, and family spaces</ThemedText>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Button label="Add Group" onPress={() => setAddGroupVisible(true)} />

        {groups.map((group) => (
          <Pressable key={group.id} onPress={() => setSelectedGroupId(group.id)}>
            <Card>
              <ThemedText style={[styles.groupName, { color: colors.textPrimary }]}>{group.name}</ThemedText>
              <ThemedText style={[styles.groupMeta, { color: colors.textSecondary }]}>Total spent {formatMoney(spentMap[group.id] ?? 0)}</ThemedText>
              <ThemedText style={[styles.groupBalance, { color: colors.textPrimary }]}>{balanceText(balanceMap[group.id] ?? 0)}</ThemedText>
            </Card>
          </Pressable>
        ))}

        {!groups.length ? (
          <Card>
            <ThemedText style={{ color: colors.textSecondary }}>No groups yet. Add a shared expense to create one.</ThemedText>
          </Card>
        ) : null}
      </ScrollView>

      <BottomSheet isVisible={Boolean(selectedGroup)} onClose={() => setSelectedGroupId(null)} snapPoints={['82%']}>
        {selectedGroup ? (
          <View style={styles.sheet}> 
            <ThemedText style={[styles.sheetTitle, { color: colors.textPrimary }]}>{selectedGroup.name}</ThemedText>
            <Card>
              <ThemedText style={[styles.sheetStat, { color: colors.textPrimary }]}>Total spent {formatMoney(spentMap[selectedGroup.id] ?? 0)}</ThemedText>
              <ThemedText style={[styles.sheetStat, { color: colors.textPrimary }]}>{balanceText(balanceMap[selectedGroup.id] ?? 0)}</ThemedText>
            </Card>

            <Card>
              <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Members</ThemedText>
              {selectedMembers.map((member) => (
                <ThemedText key={member.id} style={[styles.memberRow, { color: colors.textSecondary }]}>{member.name}</ThemedText>
              ))}
            </Card>

            <Card>
              <Pressable onPress={() => setShowBreakdown((prev) => !prev)}>
                <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Detailed balances</ThemedText>
                <ThemedText style={[styles.memberRow, { color: colors.textSecondary }]}>
                  {showBreakdown ? 'Hide details' : 'Show details'}
                </ThemedText>
              </Pressable>
              {showBreakdown ? (
                <ThemedText style={[styles.memberRow, { color: colors.textSecondary }]}>Equalized settlement matrix is hidden in v1 for simplicity.</ThemedText>
              ) : null}
            </Card>

            <Button
              label="Add Shared Expense"
              onPress={() => {
                setSelectedGroupId(null);
                openAddExpense();
              }}
            />
          </View>
        ) : null}
      </BottomSheet>
      <AddGroupSheet isVisible={addGroupVisible} onClose={() => setAddGroupVisible(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    gap: 12,
    padding: 16,
    paddingBottom: 200,
  },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  title: {
    fontSize: 35,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '500',
  },
  groupName: {
    fontSize: 22,
    fontWeight: '700',
  },
  groupMeta: {
    fontSize: 15,
    fontWeight: '500',
  },
  groupBalance: {
    fontSize: 18,
    fontWeight: '700',
  },
  sheet: {
    gap: 12,
    paddingBottom: 12,
  },
  sheetTitle: {
    fontSize: 28,
    fontWeight: '700',
  },
  sheetStat: {
    fontSize: 17,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  memberRow: {
    fontSize: 15,
    fontWeight: '500',
  },
});
