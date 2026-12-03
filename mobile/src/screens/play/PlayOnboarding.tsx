import AsyncStorage from '@react-native-async-storage/async-storage';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '../../components/PrimaryButton';
import { colors, fonts, playColors, radius, space, typography } from '../../theme/tokens';

const INTRO_KEY = 'play_onboarding_seen';

const STEPS = [
  {
    mark: '1',
    title: 'Znajdź miejsce',
    body: 'Czytaj wskazówkę i idź do punktu.',
  },
  {
    mark: '2',
    title: 'Rozwiąż zadanie',
    body: 'Jedno pytanie. Potem kolejny punkt.',
  },
  {
    mark: '3',
    title: 'Zbieraj punkty',
    body: 'Duża liczba u góry to Wasz wynik.',
  },
] as const;

export async function hasSeenPlayIntro(): Promise<boolean> {
  return (await AsyncStorage.getItem(INTRO_KEY)) === '1';
}

export async function markPlayIntroSeen(): Promise<void> {
  await AsyncStorage.setItem(INTRO_KEY, '1');
}

type PlayOnboardingProps = {
  onDone: () => void;
};

export function PlayOnboarding({ onDone }: PlayOnboardingProps) {
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const last = index === STEPS.length - 1;
  if (!step) return null;

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.progress}>
        {index + 1} / {STEPS.length}
      </Text>
      <View style={styles.card}>
        <View style={styles.badge}>
          <Text style={styles.mark}>{step.mark}</Text>
        </View>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.body}>{step.body}</Text>
      </View>
      <View style={styles.dots}>
        {STEPS.map((item, dot) => (
          <View
            key={item.mark}
            style={[styles.dot, dot === index ? styles.dotOn : null]}
          />
        ))}
      </View>
      <PrimaryButton
        label={last ? 'Zaczynamy' : 'Dalej'}
        onPress={() => {
          if (last) onDone();
          else setIndex((current) => current + 1);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    justifyContent: 'center',
    gap: space[300],
    padding: space[400],
    backgroundColor: colors.oat,
  },
  progress: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
    textAlign: 'center',
  },
  card: {
    alignItems: 'center',
    gap: space[200],
    padding: space[400],
    borderRadius: radius.sheet,
    backgroundColor: colors.oatRaised,
  },
  badge: {
    width: 88,
    height: 88,
    borderRadius: radius.sheet,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: playColors.sunSoft,
  },
  mark: {
    color: colors.forest,
    fontSize: 40,
    fontFamily: fonts.sansBold,
  },
  title: {
    color: colors.forest,
    fontSize: typography.hero,
    fontFamily: fonts.sansBold,
    textAlign: 'center',
  },
  body: {
    color: colors.forest,
    fontSize: typography.subtitle,
    fontFamily: fonts.sans,
    textAlign: 'center',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: space[100],
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.oatLine,
  },
  dotOn: {
    width: 28,
    backgroundColor: playColors.meadow,
  },
});
