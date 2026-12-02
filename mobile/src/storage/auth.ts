import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createLogger } from '../logging/logger';

const log = createLogger('storage');

const TOKEN_KEY = 'team_access_token';
const PACK_KEY = 'game_pack_json';

const LOCAL_DATA_KEYS = [
  PACK_KEY,
  'outbox_entries',
  'local_score',
  'step_local_state',
] as const;

export async function saveAccessToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  log.info('access_token_saved');
}

export async function loadAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function clearAccessToken(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

/** Token + paczka gry, skrzynka i lokalny stan rozgrywki (np. po skasowanym lobby). */
export async function clearTeamLocalData(): Promise<void> {
  await clearAccessToken();
  await AsyncStorage.multiRemove([...LOCAL_DATA_KEYS]);
  log.info('team_local_data_cleared', { keys: LOCAL_DATA_KEYS.length });
}

export async function clearGamePack(): Promise<void> {
  await AsyncStorage.removeItem(PACK_KEY);
  log.info('game_pack_cleared');
}

export async function saveGamePack(pack: unknown): Promise<void> {
  await AsyncStorage.setItem(PACK_KEY, JSON.stringify(pack));
  const steps =
    typeof pack === 'object' &&
    pack !== null &&
    'data' in pack &&
    typeof (pack as { data?: { steps?: unknown[] } }).data === 'object'
      ? (pack as { data: { steps?: unknown[] } }).data.steps?.length ?? 0
      : undefined;
  log.debug('game_pack_saved', { stepCount: steps });
}

export async function loadGamePack(): Promise<unknown | null> {
  const raw = await AsyncStorage.getItem(PACK_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    log.warn('game_pack_parse_failed');
    await clearGamePack();
    return null;
  }
}