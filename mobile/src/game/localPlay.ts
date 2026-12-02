import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StepLocalState } from './types';
const STEP_STATE_KEY = 'step_local_state';

/** Odczyt dotyczy tylko przeczytanych notatek; działania pozostają w trwałej skrzynce. */
export async function loadStepLocalState(): Promise<
  Record<string, StepLocalState>
> {
  const raw = await AsyncStorage.getItem(STEP_STATE_KEY);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, StepLocalState>)
      : {};
  } catch {
    return {};
  }
}
export async function saveStepLocalState(
  state: Record<string, StepLocalState>,
): Promise<void> {
  await AsyncStorage.setItem(STEP_STATE_KEY, JSON.stringify(state));
}
