import * as Location from 'expo-location';
import { createLogger } from '../logging/logger';
import { withTimeout } from '../utils/withTimeout';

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
  const pos = await withTimeout(
    Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    }),
    20_000,
    'Nie udało się ustalić pozycji. Wyjdź na otwartą przestrzeń i spróbuj ponownie.',
  );
  log.debug('coords_ok');
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}
