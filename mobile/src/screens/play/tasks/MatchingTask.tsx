import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { colors, fonts, space, typography } from '../../../theme/tokens';

type Pair = { id: string; left: string; right: string };

type MatchingTaskProps = {
  pairs: Pair[];
  matchRights: Record<string, string>;
  onSelect: (id: string, right: string) => void;
};

export function MatchingTask({
  pairs,
  matchRights,
  onSelect,
}: MatchingTaskProps) {
  const rights = [...new Set(pairs.map((p) => p.right))];
  return (
    <View style={styles.options}>
      {pairs.map((pair) => (
        <View key={pair.id} style={styles.matchRow}>
          <Text style={styles.matchLeft}>{pair.left}</Text>
          <View style={styles.matchOptions}>
            {rights.map((right) => (
              <PrimaryButton
                key={`${pair.id}-${right}`}
                label={right}
                variant={matchRights[pair.id] === right ? 'secondary' : 'ghost'}
                onPress={() => onSelect(pair.id, right)}
                accessibilityState={{ selected: matchRights[pair.id] === right }}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  options: { gap: space[100] },
  matchRow: { gap: space[100] },
  matchLeft: {
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
    color: colors.forest,
  },
  matchOptions: { gap: space[50] },
});
