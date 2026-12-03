import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { PrimaryButton } from '../../components/PrimaryButton';
import {
  colors,
  fonts,
  space,
  tabularNums,
  typography,
} from '../../theme/tokens';

type FinishLocalViewProps = {
  localScore: number;
  pendingOutbox: boolean;
  isOnline: boolean;
  busy: boolean;
  message: string | null;
  onSync: () => void;
  onFinish: () => void;
  onRequestLeave: () => void;
};

export function FinishLocalView({
  localScore,
  pendingOutbox,
  isOnline,
  busy,
  message,
  onSync,
  onFinish,
  onRequestLeave,
}: FinishLocalViewProps) {
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.hero}>
        <Text style={styles.title}>Wszystkie punkty zamknięte</Text>
        <Text style={styles.label}>Wynik lokalny</Text>
        <Text style={[styles.score, tabularNums]}>{localScore} pkt</Text>
        <Text style={styles.muted}>
          Oficjalne miejsce pojawi się po wysłaniu gry, gdy skrzynka jest pusta.
        </Text>
        {pendingOutbox ? (
          <Text style={styles.hint}>Skrzynka ma niewysłane wpisy.</Text>
        ) : null}
        <PrimaryButton
          label="Synchronizuj"
          leadingIcon="cloud-sync"
          variant="secondary"
          loading={busy}
          onPress={onSync}
        />
      </ScrollView>
      <View
        style={[
          styles.ctaBar,
          { paddingBottom: Math.max(insets.bottom, space[200]) },
        ]}
      >
        {!isOnline ? (
          <Text style={styles.muted}>
            Do zakończenia gry potrzebny jest internet.
          </Text>
        ) : null}
        {message ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {message}
          </Text>
        ) : null}
        <PrimaryButton
          label="Zakończ i wyślij"
          leadingIcon="flag-checkered"
          loading={busy}
          disabled={!isOnline}
          onPress={onFinish}
        />
        <PrimaryButton
          label="Wyjdź z gry"
          leadingIcon="door-open"
          variant="ghost"
          disabled={busy}
          onPress={onRequestLeave}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.oat },
  hero: {
    flexGrow: 1,
    paddingHorizontal: space[300],
    paddingVertical: space[800],
    gap: space[200],
    justifyContent: 'center',
    alignItems: 'center',
  },
  ctaBar: {
    backgroundColor: colors.oatRaised,
    borderTopWidth: 1,
    borderTopColor: colors.oatLine,
    paddingHorizontal: space[300],
    paddingTop: space[200],
    gap: space[150],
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
  muted: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
    textAlign: 'center',
  },
  hint: {
    color: colors.forest,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
  error: {
    color: colors.forest,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
});
