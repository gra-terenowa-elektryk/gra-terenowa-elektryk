import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, space, tabularNums, typography } from '../../theme/tokens';

type FinishOfficialViewProps = {
  score: number;
  place: number;
};

export function FinishOfficialView({ score, place }: FinishOfficialViewProps) {
  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.title}>Koniec gry</Text>
      <Text style={styles.label}>Oficjalny wynik</Text>
      <Text style={[styles.score, tabularNums]}>{score} pkt</Text>
      <Text style={[styles.place, tabularNums]}>Miejsce {place}</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.oat,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: space[300],
    paddingVertical: space[800],
    gap: space[200],
  },
  title: {
    fontSize: typography.hero,
    fontFamily: fonts.sansBold,
    color: colors.forest,
    textAlign: 'center',
  },
  label: {
    fontSize: typography.label,
    fontFamily: fonts.sans,
    color: colors.forestMuted,
    textAlign: 'center',
  },
  score: {
    fontSize: typography.hero,
    fontFamily: fonts.monoSemi,
    color: colors.forest,
    textAlign: 'center',
  },
  place: {
    fontSize: typography.title,
    fontFamily: fonts.monoSemi,
    color: colors.forest,
    textAlign: 'center',
  },
});
