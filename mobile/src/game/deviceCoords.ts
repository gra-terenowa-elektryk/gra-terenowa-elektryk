import * as Location from 'expo-location';
import { createLogger } from '../logging/logger';

const log = createLogger('game');

export async function deviceCoords(): Promise<{
  lat: number;
  lng: number;
} | null> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    log.debug('coords_permission_denied', { status });
    return null;
  }
  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  const lat = Math.round(pos.coords.latitude * 1000) / 1000;
  const lng = Math.round(pos.coords.longitude * 1000) / 1000;
  log.debug('coords_ok', { lat, lng });
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}
