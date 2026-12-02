import { getAdminToken } from '@/api/auth';

export type RealtimeEnvelope = {
  event: string;
  lobby_id: string;
  sent_at: string;
  data: Record<string, unknown>;
};

export function adminLobbySocketUrl(lobbyId: string): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const token = encodeURIComponent(getAdminToken());
  return `${proto}//${window.location.host}/api/v1/ws/admin/lobbies/${lobbyId}?admin_token=${token}`;
}

export function connectAdminLobbySocket(
  lobbyId: string,
  onEvent: (envelope: RealtimeEnvelope) => void,
  onConnect?: () => void,
): () => void {
  let ws: WebSocket | undefined;
  let pingTimer: number | undefined;
  let reconnectTimer: number | undefined;
  let disposed = false;
  let attempts = 0;

  function connect() {
    if (disposed || !getAdminToken()) return;
    const socket = new WebSocket(adminLobbySocketUrl(lobbyId));
    ws = socket;
    socket.addEventListener('open', () => {
      attempts = 0;
      onConnect?.();
    pingTimer = window.setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send('ping');
      }
    }, 25000);
  });

  socket.addEventListener('message', (ev) => {
    if (typeof ev.data !== 'string' || ev.data === 'pong') {
      return;
    }
    try {
      const data: unknown = JSON.parse(ev.data);
      if (data && typeof data === 'object' && 'event' in data && typeof data.event === 'string') onEvent(data as RealtimeEnvelope);
    } catch {
      /* ignore unknown frames */
    }
  });
    socket.addEventListener('close', (event) => {
      window.clearInterval(pingTimer);
      if (!disposed && ![1008, 4001, 4003, 4401, 4403].includes(event.code)) {
        reconnectTimer = window.setTimeout(connect, Math.min(30000, 1000 * 2 ** attempts++));
      }
    });
  }
  connect();

  return () => {
    disposed = true;
    window.clearTimeout(reconnectTimer);
    if (pingTimer) {
      window.clearInterval(pingTimer);
    }
    ws?.close();
  };
}
