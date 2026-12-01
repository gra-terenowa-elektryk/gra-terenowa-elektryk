import { API_PREFIX } from '../api/client';
import type { ExclusionReason } from '../screens/ExcludedScreen';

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

function exclusionFromEvent(event: string): ExclusionReason {
  if (event === 'lobby.team_blocked') {
    return 'block';
  }
  if (event === 'lobby.team_removed') {
    return 'removed';
  }
  return 'kick';
}

export function connectTeamSocket(
  accessToken: string,
  onEvent: (envelope: RealtimeEnvelope) => void,
  onExcluded: (reason: ExclusionReason) => void,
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
        onExcluded(exclusionFromEvent(envelope.event));
        ws.close();
      }
    } catch {
      /* ignore */
    }
  });

  ws.addEventListener('close', (ev) => {
    if (ev.code === 4403) {
      onExcluded('kick');
    }
  });

  return () => ws.close();
}