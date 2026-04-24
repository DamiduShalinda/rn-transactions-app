import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddSpaceSheet } from '@/components/add-space-sheet';
import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DrawerMenuButton } from '@/components/ui/drawer-menu-button';
import { getSpaceMemberCountMap, getTotalSpentInSpace, spacesQuery, spaceMembersQuery } from '@/db';
import { useSpacesStore } from '@/features/spaces/store';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import type { SpaceType } from '@/db/schema';

const spaceIconByType: Record<SpaceType, keyof typeof MaterialIcons.glyphMap> = {
  personal: 'person',
  trip: 'flight-takeoff',
  home: 'home',
  couple: 'favorite',
  friends: 'groups',
  event: 'celebration',
};

export default function SpacesScreen() {
  const { colors } = useBudgetTheme();
  const { formatMoney } = useCurrencyFormatter();
  const { selectedSpaceId, setSelectedSpaceId } = useSpacesStore();

  const { data: spaces = [] } = useLiveQuery(spacesQuery());
  const [spentMap, setSpentMap] = useState<Record<string, number>>({});
  const [memberCountMap, setMemberCountMap] = useState<Record<string, number>>({});
  const [addSpaceVisible, setAddSpaceVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const entries = await Promise.all(
        spaces.map(async (space) => ({
          spaceId: space.id,
          spent: await getTotalSpentInSpace(space.id),
        })),
      );

      if (!cancelled) {
        setSpentMap(Object.fromEntries(entries.map((item) => [item.spaceId, item.spent])));
        const memberCounts = await getSpaceMemberCountMap();
        setMemberCountMap(Object.fromEntries(Array.from(memberCounts.entries())));
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [spaces]);

  const selectedSpace = useMemo(
    () => spaces.find((space) => space.id === selectedSpaceId) ?? null,
    [selectedSpaceId, spaces],
  );
  const sortedSpaces = useMemo(
    () => [...spaces].sort((a, b) => (spentMap[b.id] ?? 0) - (spentMap[a.id] ?? 0)),
    [spaces, spentMap],
  );

  const { data: selectedMembers = [] } = useLiveQuery(spaceMembersQuery(selectedSpaceId ?? '__none__'));

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}> 
      <View style={styles.topBar}>
        <View style={styles.header}>
          <DrawerMenuButton />
          <View>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Spaces</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>Trips, home, events, personal, and shared spaces</ThemedText>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Button label="+ Create Space" onPress={() => setAddSpaceVisible(true)} style={styles.cta} />

        <View style={styles.introWrap}>
          <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Your spaces</ThemedText>
          <ThemedText style={[styles.sectionMeta, { color: colors.textSecondary }]}>
            Track spending by projects, trips, or shared groups
          </ThemedText>
        </View>

        {sortedSpaces.map((space) => (
          <Pressable key={space.id} onPress={() => setSelectedSpaceId(space.id)}>
            <Card style={[styles.spaceCard, { borderColor: colors.border }]}>
              <View style={styles.spaceTop}>
                <View style={styles.spaceLeft}>
                  <View style={[styles.iconWrap, { backgroundColor: colors.surfaceRaised }]}>
                    <MaterialIcons name={spaceIconByType[space.type]} size={18} color={colors.textPrimary} />
                  </View>
                  <ThemedText style={[styles.spaceName, { color: colors.textPrimary }]}>{space.name}</ThemedText>
                </View>
                <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />
              </View>
              <ThemedText style={[styles.spaceTotal, { color: colors.textPrimary }]}>{formatMoney(spentMap[space.id] ?? 0)} spent</ThemedText>
              <ThemedText style={[styles.spaceMeta, { color: colors.textSecondary }]}>
                {memberCountMap[space.id] ?? 0} member{(memberCountMap[space.id] ?? 0) === 1 ? '' : 's'}
              </ThemedText>
            </Card>
          </Pressable>
        ))}
        {!sortedSpaces.length ? (
          <ThemedText style={[styles.sectionMeta, { color: colors.textSecondary }]}>No spaces yet. Create your first space.</ThemedText>
        ) : null}
      </ScrollView>

      <BottomSheet isVisible={Boolean(selectedSpace)} onClose={() => setSelectedSpaceId(null)} snapPoints={['58%']}>
        {selectedSpace ? (
          <View style={styles.sheet}> 
            <ThemedText style={[styles.sheetTitle, { color: colors.textPrimary }]}>{selectedSpace.name}</ThemedText>
            <Card>
              <ThemedText style={[styles.spaceMeta, { color: colors.textSecondary }]}>Type {selectedSpace.type}</ThemedText>
              <ThemedText style={[styles.spaceMeta, { color: colors.textSecondary }]}>Members {selectedMembers.length}</ThemedText>
              <ThemedText style={[styles.spaceTotal, { color: colors.textPrimary }]}>Total spent {formatMoney(spentMap[selectedSpace.id] ?? 0)}</ThemedText>
            </Card>
          </View>
        ) : null}
      </BottomSheet>

      <AddSpaceSheet isVisible={addSpaceVisible} onClose={() => setAddSpaceVisible(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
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
  content: {
    gap: 12,
    padding: 16,
    paddingBottom: 200,
  },
  cta: {
    marginBottom: 10,
    minHeight: 56,
  },
  introWrap: {
    gap: 3,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  sectionMeta: {
    fontSize: 14,
    fontWeight: '500',
  },
  spaceCard: {
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  spaceTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  spaceLeft: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  iconWrap: {
    alignItems: 'center',
    borderRadius: 999,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  spaceName: {
    fontSize: 20,
    fontWeight: '700',
  },
  spaceMeta: {
    fontSize: 14,
    fontWeight: '500',
  },
  spaceTotal: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  sheet: {
    gap: 12,
    paddingBottom: 12,
  },
  sheetTitle: {
    fontSize: 28,
    fontWeight: '700',
  },
});
