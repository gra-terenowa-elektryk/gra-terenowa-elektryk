export function lobbyStatusLabel(
  status: 'waiting' | 'active' | 'finished',
): string {
  switch (status) {
    case 'waiting':
      return 'Oczekuje';
    case 'active':
      return 'Aktywne';
    case 'finished':
      return 'Zakończone';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

export function playStatusLabel(
  status: 'lobby' | 'ready' | 'playing' | 'finished',
): string {
  switch (status) {
    case 'lobby':
      return 'Poczekalnia';
    case 'ready':
      return 'Gotowa';
    case 'playing':
      return 'W grze';
    case 'finished':
      return 'Zakończona';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

export function originLabel(origin: 'resident' | 'visitor'): string {
  switch (origin) {
    case 'resident':
      return 'Mieszkaniec';
    case 'visitor':
      return 'Gość';
    default: {
      const _exhaustive: never = origin;
      return _exhaustive;
    }
  }
}
