import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'team_access_token';
const PACK_KEY = 'game_pack_json';

export async function saveAccessToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function loadAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function clearAccessToken(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function saveGamePack(pack: unknown): Promise<void> {
  await AsyncStorage.setItem(PACK_KEY, JSON.stringify(pack));
}

export async function loadGamePack(): Promise<unknown | null> {
  const raw = await AsyncStorage.getItem(PACK_KEY);
  if (!raw) {
    return null;
  }
  return JSON.parse(raw) as unknown;
}