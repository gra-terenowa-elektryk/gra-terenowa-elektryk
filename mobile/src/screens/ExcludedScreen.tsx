import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '../components/PrimaryButton';
import { colors, fonts, space, typography } from '../theme/tokens';

export type ExclusionReason = 'kick' | 'block' | 'removed';

type ExcludedScreenProps = {
  reason: ExclusionReason;
  onLeave: () => void;
};

const MESSAGES: Record<ExclusionReason, { title: string; body: string }> = {
  kick: {
    title: 'Drużyna wykickowana',
    body: 'Organizator usunął drużynę z lobby. Lokalna skrzynka zostaje na urządzeniu, ale nie wejdzie już do oficjalnego wyniku.',
  },
  block: {
    title: 'Drużyna zablokowana',
    body: 'Ta nazwa została zablokowana w tym lobby. Możesz dołączyć ponownie inną nazwą dopiero po zakończeniu sesji przez organizatora.',
  },
  removed: {
    title: 'Drużyna usunięta',
    body: 'Rejestracja została skasowana na serwerze. Niewysłane wpisy skrzynki nadal są na telefonie.',
  },
};

export function ExcludedScreen({ reason, onLeave }: ExcludedScreenProps) {
  const copy = MESSAGES[reason];
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.accent} accessibilityRole="alert" />
      <View style={styles.inner}>
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={styles.body}>{copy.body}</Text>
        <PrimaryButton label="Wróć do dołączenia" onPress={onLeave} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.oat,
  },
  accent: {
    height: 4,
    backgroundColor: colors.tomato,
    width: '100%',
  },
  inner: {
    flex: 1,
    padding: space[300],
    gap: space[300],
    justifyContent: 'center',
  },
  title: {
    fontSize: typography.title,
    fontFamily: fonts.sansBold,
    color: colors.forest,
  },
  body: {
    fontSize: typography.body,
    fontFamily: fonts.sans,
    color: colors.forest,
    lineHeight: 22,
  },
});