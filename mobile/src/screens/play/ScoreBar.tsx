import { StyleSheet, Text, View } from 'react-native';
import {
  colors,
  fonts,
  playColors,
  radius,
  space,
  tabularNums,
  typography,
} from '../../theme/tokens';

type ScoreBarProps = {
  localScore: number;
  stepIndex: number;
  stepCount: number;
  officialScore?: number;
  officialPlace?: number | null;
  isOnline: boolean;
  pendingOutbox: boolean;
};

export function ScoreBar({
  localScore,
  stepIndex,
  stepCount,
  officialScore,
  officialPlace,
  isOnline,
  pendingOutbox,
}: ScoreBarProps) {
  const place =
    officialPlace && officialPlace > 0 ? `${officialPlace}. miejsce` : null;
  const board =
    officialScore !== undefined ? `tablica ${officialScore}` : null;
  const chips = [
    !isOnline ? 'Bez sieci' : null,
    pendingOutbox ? 'Do wysłania' : null,
    place,
    board,
  ].filter((chip): chip is string => Boolean(chip));
  return (
    <View style={styles.card}>
      <Text style={styles.kicker}>
        Punkt {stepIndex + 1} z {stepCount}
      </Text>
      <Text style={[styles.score, tabularNums]} accessibilityLabel={`Wynik ${localScore}`}>
        {localScore}
      </Text>
      <Text style={styles.caption}>Wasze punkty</Text>
      {chips.length > 0 ? (
        <View style={styles.chips}>
          {chips.map((chip) => (
            <Text key={chip} style={styles.chip}>
              {chip}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[50],
    padding: space[300],
    borderRadius: radius.sheet,
    backgroundColor: playColors.meadow,
  },
  kicker: {
    color: playColors.inkOnMeadow,
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
  },
  score: {
    color: playColors.inkOnMeadow,
    fontSize: 56,
    lineHeight: 64,
    fontFamily: fonts.sansBold,
  },
  caption: {
    color: playColors.inkOnMeadow,
    fontSize: typography.body,
    fontFamily: fonts.sans,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[100],
    marginTop: space[100],
  },
  chip: {
    overflow: 'hidden',
    color: colors.forest,
    backgroundColor: playColors.inkOnMeadow,
    borderRadius: radius.sheet,
    paddingHorizontal: space[150],
    paddingVertical: space[50],
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
  },
});
