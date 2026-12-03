import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '../../components/PrimaryButton';
import {
  colors,
  fonts,
  space,
  tabularNums,
  typography,
} from '../../theme/tokens';

type FinishOfficialViewProps = {
  score: number;
  place: number;
  onLeave: () => void;
  pendingPhotoCount: number;
};

export function FinishOfficialView({
  score,
  place,
  onLeave,
  pendingPhotoCount,
}: FinishOfficialViewProps) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.oat }}>
      <ScrollView contentContainerStyle={styles.safe}>
        <Text style={styles.title}>Koniec gry</Text>
        <Text style={styles.label}>Oficjalny wynik</Text>
        <Text style={[styles.score, tabularNums]}>{score} pkt</Text>
        <Text style={[styles.place, tabularNums]}>Miejsce {place}</Text>
        <Text style={styles.label}>
          Wynik i miejsce mogą się zmienić po ocenie zdjęć i ukończeniu gry
          przez pozostałe drużyny.
        </Text>
        {pendingPhotoCount > 0 ? (
          <Text style={styles.label} accessibilityLiveRegion="polite">
            Zdjęcia oczekujące na ocenę: {pendingPhotoCount}. Zachowaj tę sesję,
            aby w razie odrzucenia móc poprawić zadanie.
          </Text>
        ) : null}
        <Text style={styles.label}>
          Dziękujemy za wspólną grę i odkrywanie Płocka.
        </Text>
        <PrimaryButton
          label="Dołącz do kolejnej gry"
          leadingIcon="login"
          variant="secondary"
          onPress={onLeave}
          disabled={pendingPhotoCount > 0}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flexGrow: 1,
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
