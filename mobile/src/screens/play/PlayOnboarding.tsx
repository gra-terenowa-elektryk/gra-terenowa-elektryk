import AsyncStorage from '@react-native-async-storage/async-storage';
import { IntroDeck } from '../../components/IntroDeck';

const INTRO_KEY = 'play_onboarding_seen';

const STEPS = [
  {
    id: 'play-find',
    icon: 'map-marker-radius',
    title: 'Znajdź miejsce',
    body: 'Czytaj wskazówkę i idź do punktu.',
  },
  {
    id: 'play-task',
    icon: 'puzzle',
    title: 'Rozwiąż zadanie',
    body: 'Jedno pytanie. Potem kolejny punkt.',
  },
  {
    id: 'play-score',
    icon: 'trophy',
    title: 'Wasze punkty',
    body: 'Zielona karta u góry pokazuje wynik całej drużyny. Większa liczba = lepiej.',
  },
  {
    id: 'play-penalty',
    icon: 'minus-circle-outline',
    title: 'Minus za skróty',
    body: 'Podpowiedź i pominięcie zadań odejmują punkty. Zanim to zrobisz, zobaczysz pytanie.',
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