import { API_PREFIX } from '../api/client';
import { createLogger } from '../logging/logger';
import { redactWsUrl } from '../logging/sanitize';
import type { ExclusionReason } from '../screens/ExcludedScreen';

const log = createLogger('ws');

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

const EXCLUSION_EVENTS = [
  'lobby.team_kicked',
  'lobby.team_blocked',
  'lobby.team_removed',
] as const;

function isExclusionEvent(
  event: string,
): event is (typeof EXCLUSION_EVENTS)[number] {
  return (EXCLUSION_EVENTS as readonly string[]).includes(event);
}

function exclusionFromEvent(
  event: (typeof EXCLUSION_EVENTS)[number],
): ExclusionReason {
  switch (event) {
    case 'lobby.team_blocked':
      return 'block';
    case 'lobby.team_removed':
      return 'removed';
    case 'lobby.team_kicked':
      return 'kick';
    default: {
      const _exhaustive: never = event;
      return _exhaustive;
    }
  }
}

export function exclusionReasonForEnvelope(
  event: string,
  data: Record<string, unknown>,
  ownTeamId: string | null,
): ExclusionReason | null {
  if (!isExclusionEvent(event)) {
    return null;
  }
  const eventTeamId = typeof data.team_id === 'string' ? data.team_id : null;
  if (eventTeamId && eventTeamId !== ownTeamId) {
    return null;
  }
  return exclusionFromEvent(event);
}

function envelopeLogData(
  data: Record<string, unknown>,
): Record<string, unknown> {
  const pick: Record<string, unknown> = {};
  const keys = [
    'score',
    'submission_id',
    'verification_status',
    'leaderboard',
  ] as const;
  for (const key of keys) {
    if (key in data) {
      pick[key] =
        key === 'leaderboard' && Array.isArray(data.leaderboard)
          ? { length: data.leaderboard.length }
          : data[key];
    }
  }
  return pick;
}

export function connectTeamSocket(
  accessToken: string,
  onEvent: (envelope: RealtimeEnvelope) => void,
  onExcluded: (reason: ExclusionReason) => void,
  getOwnTeamId: () => string | null = () => null,
): () => void {
  const url = teamSocketUrl(accessToken);
  let socket: WebSocket | null = null;
  let stopped = false;
  let attempt = 0;
  let reconnect: ReturnType<typeof setTimeout> | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;

  function connect() {
    if (stopped) return;
    log.info('connect', { url: redactWsUrl(url) });
    const ws = new WebSocket(url);
    socket = ws;
    ws.addEventListener('open', () => {
      attempt = 0;
      ws.send('ping');
      heartbeat = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send('ping');
      }, 25_000);
    });
    ws.addEventListener('error', () => log.warn('socket_error'));
    ws.addEventListener('message', (event) => {
      if (stopped || typeof event.data !== 'string' || event.data === 'pong')
        return;
      try {
        const envelope = JSON.parse(event.data) as RealtimeEnvelope;
        if (
          typeof envelope.event !== 'string' ||
          !envelope.data ||
          typeof envelope.data !== 'object'
        )
          return;
        log.info('message', {
          event: envelope.event,
          data: envelopeLogData(envelope.data),
        });
        const exclusion = exclusionReasonForEnvelope(
          envelope.event,
          envelope.data,
          getOwnTeamId(),
        );
        if (exclusion) {
          stopped = true;
          onExcluded(exclusion);
          ws.close();
          return;
        }
        onEvent(envelope);
      } catch (error) {
        log.warn('message_parse_failed', { message: String(error) });
      }
    });
    ws.addEventListener('close', (event) => {
      clearInterval(heartbeat);
      if (stopped) return;
      if (event.code === 4403 || event.code === 4401) {
        stopped = true;
        onExcluded(event.code === 4403 ? 'kick' : 'removed');
        return;
      }
      const delay = Math.min(30_000, 1000 * 2 ** attempt++);
      reconnect = setTimeout(connect, delay);
    });
  }
  connect();
  return () => {
    stopped = true;
    clearTimeout(reconnect);
    clearInterval(heartbeat);
    socket?.close();
  };
}
