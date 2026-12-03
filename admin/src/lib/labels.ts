export function gameStatusLabel(status: 'draft' | 'published' | 'archived'): string {
  switch (status) {
    case 'draft':
      return 'Szkic';
    case 'published':
      return 'Opublikowana';
    case 'archived':
      return 'Archiwum';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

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

export function teamStatusLabel(
  status: 'active' | 'kicked' | 'blocked',
): string {
  switch (status) {
    case 'active':
      return 'Aktywna';
    case 'kicked':
      return 'Wyrzucona';
    case 'blocked':
      return 'Zablokowana';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

export function confirmByLabel(value: 'gps' | 'name' | 'either'): string {
  switch (value) {
    case 'gps':
      return 'GPS';
    case 'name':
      return 'Nazwa';
    case 'either':
      return 'GPS lub nazwa';
    default: {
      const _exhaustive: never = value;
      return _exhaustive;
    }
  }
}

export function revealAsLabel(value: 'route' | 'name'): string {
  switch (value) {
    case 'route':
      return 'Trasa';
    case 'name':
      return 'Nazwa';
    default: {
      const _exhaustive: never = value;
      return _exhaustive;
    }
  }
}
