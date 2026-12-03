import AsyncStorage from '@react-native-async-storage/async-storage';
import { createLogger } from '../logging/logger';
import { clearTeamLocalData } from './auth';

const log = createLogger('dev');

/** Czyści dane jak przy pierwszym uruchomieniu — tylko w buildzie deweloperskim. */
export async function devResetAppStorage(): Promise<void> {
  if (typeof __DEV__ !== 'undefined' && !__DEV__) return;
  await clearTeamLocalData();
  await AsyncStorage.clear();
  log.info('dev_app_storage_reset');
}