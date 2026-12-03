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
    title: 'Drużyna wykluczona z gry',
    body: 'Organizator wykluczył drużynę z tej rozgrywki. Sesja i lokalne dane gry zostały usunięte. W razie pytań skontaktuj się z organizatorem.',
  },
  block: {
    title: 'Drużyna zablokowana',
    body: 'Organizator zablokował drużynę w tej rozgrywce. Skontaktuj się z nim, zanim ponownie dołączysz do gry.',
  },
  removed: {
    title: 'Drużyna usunięta',
    body: 'Ta sesja nie jest już dostępna. Możesz wrócić do formularza i dołączyć kodem od organizatora.',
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
        <PrimaryButton
          label="Wróć do dołączenia"
          leadingIcon="door-open"
          onPress={onLeave}
        />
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
