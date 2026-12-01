import { API_PREFIX } from '../api/client';

export type RealtimeEnvelope = {
  event: string;
  lobby_id: string;
  sent_at: string;
  data: Record<string, unknown>;
};

export function teamSocketUrl(accessToken: string): string {
  const apiUrl = new URL(API_PREFIX);
  const wsProto = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  const basePath = apiUrl.pathname.replace(/\/$/, '');
  return `${wsProto}//${apiUrl.host}${basePath}/ws/teams?access_token=${encodeURIComponent(accessToken)}`;
}

export function connectTeamSocket(
  accessToken: string,
  onEvent: (envelope: RealtimeEnvelope) => void,
  onKicked: () => void,
): () => void {
  const ws = new WebSocket(teamSocketUrl(accessToken));

  ws.addEventListener('open', () => {
    ws.send('ping');
  });

  ws.addEventListener('message', (ev) => {
    if (typeof ev.data !== 'string' || ev.data === 'pong') {
      return;
    }
    try {
      const envelope = JSON.parse(ev.data) as RealtimeEnvelope;
      onEvent(envelope);
      if (
        envelope.event === 'lobby.team_kicked' ||
        envelope.event === 'lobby.team_blocked' ||
        envelope.event === 'lobby.team_removed'
      ) {
        onKicked();
        ws.close();
      }
    } catch {
      /* ignore */
    }
  });

  ws.addEventListener('close', (ev) => {
    if (ev.code === 4403) {
      onKicked();
    }
  });

  return () => ws.close();
}