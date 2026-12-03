import AsyncStorage from '@react-native-async-storage/async-storage';
import { IntroDeck } from '../../components/IntroDeck';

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
  return <IntroDeck steps={STEPS} onDone={onDone} />;
}
