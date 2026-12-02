import type { GamePackStep } from './types';

export function distanceM(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const radiusEarthM = 6_371_000;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dPhi = ((lat2 - lat1) * Math.PI) / 180;
  const dLambda = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const clamped = Math.min(1, Math.max(0, a));
  const c = 2 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1 - clamped));
  return radiusEarthM * c;
}

export function evaluateDiscoveryLocal(
  confirmBy: GamePackStep['confirm_by'],
  placeName: string,
  targetName: string,
  clientLat: number,
  clientLng: number,
  targetLat: number,
  targetLng: number,
  radiusM: number,
): boolean {
  const entered = placeName.trim().toLowerCase();
  const target = targetName.trim().toLowerCase();
  if (confirmBy === 'name') {
    return entered.length > 0 && entered === target;
  }
  if (confirmBy === 'gps') {
    return distanceM(clientLat, clientLng, targetLat, targetLng) <= radiusM;
  }
  if (entered.length > 0 && entered === target) {
    return true;
  }
  return distanceM(clientLat, clientLng, targetLat, targetLng) <= radiusM;
}
