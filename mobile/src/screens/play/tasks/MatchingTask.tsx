import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, playColors, radius, space, typography } from '../../../theme/tokens';

type Pair = { id: string; left: string; right: string };

type MatchingTaskProps = {
  pairs: Pair[];
  matchRights: Record<string, string>;
  onSelect: (id: string, right: string) => void;
};

function shuffledRights(rights: string[], seed: string): string[] {
  const arr = [...rights];
  let hash = 0;
  for (const char of seed) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  for (let index = arr.length - 1; index > 0; index -= 1) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const swap = hash % (index + 1);
    [arr[index], arr[swap]] = [arr[swap], arr[index]];
  }
  return arr;
}

export function MatchingTask({
  pairs,
  matchRights,
  onSelect,
}: MatchingTaskProps) {
  const rights = useMemo(
    () => [...new Set(pairs.map((pair) => pair.right))],
    [pairs],
  );
  const shuffled = useMemo(
    () => shuffledRights(rights, pairs.map((pair) => pair.id).join(':')),
    [pairs, rights],
  );
  const [activeId, setActiveId] = useState<string | null>(pairs[0]?.id ?? null);

  const takenByRight = useMemo(() => {
    const map = new Map<string, string>();
    for (const pair of pairs) {
      const chosen = matchRights[pair.id];
      if (chosen) map.set(chosen, pair.id);
    }
    return map;
  }, [matchRights, pairs]);

  return (
    <View style={styles.stack}>
      <Text style={styles.hint}>Wybierz słowo, potem dopasowanie poniżej.</Text>
      <View style={styles.rows}>
        {pairs.map((pair, index) => {
          const active = pair.id === activeId;
          const chosen = matchRights[pair.id];
          return (
            <Pressable
              key={pair.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setActiveId(pair.id)}
              style={[
                styles.row,
                active ? styles.rowActive : null,
                chosen ? styles.rowDone : null,
              ]}
            >
              <Text style={styles.index}>{index + 1}</Text>
              <Text style={styles.left} numberOfLines={2}>
                {pair.left}
              </Text>
              <View style={[styles.pill, chosen ? styles.pillOn : null]}>
                <Text
                  style={[styles.pillText, chosen ? styles.pillTextOn : null]}
                  numberOfLines={1}
                >
                  {chosen ?? '—'}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.poolLabel}>Dopasuj</Text>
      <View style={styles.pool}>
        {shuffled.map((right) => {
          const owner = takenByRight.get(right);
          const assignedHere = owner === activeId;
          const takenElsewhere = Boolean(owner && owner !== activeId);
          const disabled = !activeId || takenElsewhere;
          return (
            <Pressable
              key={right}
              accessibilityRole="button"
              accessibilityState={{ disabled, selected: assignedHere }}
              disabled={disabled}
              onPress={() => {
                if (!activeId) return;
                onSelect(activeId, right);
              }}
              style={[
                styles.chip,
                assignedHere ? styles.chipOn : null,
                takenElsewhere ? styles.chipTaken : null,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  assignedHere ? styles.chipTextOn : null,
                  takenElsewhere ? styles.chipTextMuted : null,
                ]}
                numberOfLines={2}
              >
                {right}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[200] },
  hint: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
  rows: { gap: space[100] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[100],
    padding: space[150],
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.oatLine,
    backgroundColor: colors.oat,
  },
  rowActive: {
    borderColor: playColors.meadow,
    borderWidth: 2,
    backgroundColor: colors.oatRaised,
  },
  rowDone: {
    backgroundColor: colors.oatRaised,
  },
  index: {
    width: 28,
    textAlign: 'center',
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.monoSemi,
  },
  left: {
    flex: 1,
    color: colors.forest,
    fontSize: typography.body,
    fontFamily: fonts.sansSemi,
  },
  pill: {
    minWidth: 88,
    maxWidth: '42%',
    paddingVertical: space[50],
    paddingHorizontal: space[100],
    borderRadius: radius.control,
    backgroundColor: colors.oatSunken,
  },
  pillOn: {
    backgroundColor: playColors.sunSoft,
  },
  pillText: {
    textAlign: 'center',
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
  pillTextOn: {
    color: colors.forest,
    fontFamily: fonts.sansSemi,
  },
  poolLabel: {
    color: colors.forest,
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
  },
  pool: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[100],
  },
  chip: {
    paddingVertical: space[100],
    paddingHorizontal: space[150],
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.oatLine,
    backgroundColor: colors.oatRaised,
    maxWidth: '48%',
    minWidth: '30%',
  },
  chipOn: {
    borderColor: playColors.meadow,
    backgroundColor: playColors.meadow,
  },
  chipTaken: {
    opacity: 0.4,
  },
  chipText: {
    textAlign: 'center',
    color: colors.forest,
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
  },
  chipTextOn: {
    color: playColors.inkOnMeadow,
  },
  chipTextMuted: {
    color: colors.forestMuted,
  },
});