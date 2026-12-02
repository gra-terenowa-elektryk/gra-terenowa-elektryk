import { StyleSheet, Text, View } from 'react-native';
import { Card } from '../../components/Card';
import {
  colors,
  fonts,
  space,
  tabularNums,
  typography,
} from '../../theme/tokens';

type ScoreBarProps = {
  localScore: number;
  officialScore?: number;
  officialPlace?: number | null;
  isOnline: boolean;
  pendingOutbox: boolean;
};

export function ScoreBar({
  localScore,
  officialScore,
  officialPlace,
  isOnline,
  pendingOutbox,
}: ScoreBarProps) {
  return (
    <Card style={styles.bar}>
      <View style={styles.row}>
        <Text style={styles.label}>Wynik lokalny</Text>
        <Text style={[styles.value, tabularNums]}>{localScore}</Text>
      </View>
      {officialScore !== undefined ? (
        <Text style={[styles.muted, tabularNums]}>
          Oficjalnie: {officialScore} pkt
          {officialPlace ? ` · miejsce ${officialPlace}` : ''}
        </Text>
      ) : null}
      <Text style={styles.note}>
        Wynik na telefonie jest lokalny do „Zakończ i wyślij”.
      </Text>
      {!isOnline ? <Text style={styles.muted}>Brak sieci</Text> : null}
      {pendingOutbox ? (
        <Text style={styles.hint}>Oczekują wpisy w skrzynce</Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: space[100],
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
  value: {
    color: colors.forest,
    fontSize: typography.title,
    fontFamily: fonts.monoSemi,
  },
  muted: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
  note: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
  hint: {
    color: colors.forest,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
});
