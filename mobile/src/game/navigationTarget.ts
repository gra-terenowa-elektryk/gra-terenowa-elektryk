import type { GamePackStep, StepLocalState } from './types';

export type NavTarget = {
  lat: number;
  lng: number;
  label?: string;
};

export function navigationTarget(
  step: GamePackStep,
  local: StepLocalState,
  isResident: boolean,
): NavTarget | null {
  if (!isResident) {
    return {
      lat: step.lat,
      lng: step.lng,
      label: step.reveal_as === 'name' ? step.place_name : undefined,
    };
  }
  if (local.revealLat != null && local.revealLng != null) {
    return { lat: local.revealLat, lng: local.revealLng };
  }
  return null;
}