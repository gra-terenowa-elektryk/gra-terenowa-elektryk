export type RealtimeEnvelope = {
  event: string;
  lobby_id: string;
  sent_at: string;
  data: Record<string, unknown>;
};

function adminToken(): string {
  return import.meta.env.VITE_ADMIN_TOKEN ?? 'dev';
}

export function adminLobbySocketUrl(lobbyId: string): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const token = encodeURIComponent(adminToken());
  return `${proto}//${window.location.host}/api/v1/ws/admin/lobbies/${lobbyId}?admin_token=${token}`;
}

export function connectAdminLobbySocket(
  lobbyId: string,
  onEvent: (envelope: RealtimeEnvelope) => void,
): () => void {
  const url = adminLobbySocketUrl(lobbyId);
  const ws = new WebSocket(url);
  let pingTimer: number | undefined;

  ws.addEventListener('open', () => {
    pingTimer = window.setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send('ping');
      }
    }, 25000);
  });

  ws.addEventListener('message', (ev) => {
    if (typeof ev.data !== 'string' || ev.data === 'pong') {
      return;
    }
    try {
      onEvent(JSON.parse(ev.data) as RealtimeEnvelope);
    } catch {
      /* ignore unknown frames */
    }
  });

  return () => {
    if (pingTimer) {
      window.clearInterval(pingTimer);
    }
    ws.close();
  };
}