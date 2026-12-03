import AsyncStorage from '@react-native-async-storage/async-storage';
import { IntroDeck } from '../components/IntroDeck';

const INTRO_KEY = 'join_onboarding_seen';

const STEPS = [
  {
    id: 'join-code',
    icon: 'qrcode-scan',
    title: 'Weź kod',
    body: 'Prowadzący poda sześć znaków albo kod QR.',
  },
  {
    id: 'join-name',
    icon: 'account-group',
    title: 'Nazwij drużynę',
    body: 'Krótka nazwa, którą wszyscy zobaczą.',
  },
  {
    id: 'join-go',
    icon: 'run',
    title: 'Ruszajcie',
    body: 'Po starcie szukacie miejsc i rozwiązujecie zadania.',
  },
] as const;

export async function hasSeenJoinIntro(): Promise<boolean> {
  return (await AsyncStorage.getItem(INTRO_KEY)) === '1';
}

export async function markJoinIntroSeen(): Promise<void> {
  await AsyncStorage.setItem(INTRO_KEY, '1');
}

type JoinOnboardingProps = {
  onDone: () => void;
};

export function JoinOnboarding({ onDone }: JoinOnboardingProps) {
  return <IntroDeck steps={STEPS} doneLabel="Do formularza" onDone={onDone} />;
}