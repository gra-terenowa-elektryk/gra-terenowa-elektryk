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

function exclusionFromEvent(event: string): ExclusionReason {
  if (event === 'lobby.team_blocked') {
    return 'block';
  }
  if (event === 'lobby.team_removed') {
    return 'removed';
  }
  return 'kick';
}

function envelopeLogData(data: Record<string, unknown>): Record<string, unknown> {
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
): () => void {
  const url = teamSocketUrl(accessToken);
  log.info('connect', { url: redactWsUrl(url) });
  const ws = new WebSocket(url);

  ws.addEventListener('open', () => {
    log.debug('open');
    ws.send('ping');
  });

  ws.addEventListener('error', () => {
    log.warn('socket_error');
  });

  ws.addEventListener('message', (ev) => {
    if (typeof ev.data !== 'string') {
      return;
    }
    if (ev.data === 'pong') {
      log.debug('pong');
      return;
    }
    try {
      const envelope = JSON.parse(ev.data) as RealtimeEnvelope;
      log.info('message', {
        event: envelope.event,
        lobby_id: envelope.lobby_id,
        sent_at: envelope.sent_at,
        data: envelopeLogData(envelope.data),
      });
      onEvent(envelope);
      if (
        envelope.event === 'lobby.team_kicked' ||
        envelope.event === 'lobby.team_blocked' ||
        envelope.event === 'lobby.team_removed'
      ) {
        const reason = exclusionFromEvent(envelope.event);
        log.info('excluded', { reason, event: envelope.event });
        onExcluded(reason);
        ws.close();
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      log.warn('message_parse_failed', { errorMessage: errMsg });
    }
  });

  ws.addEventListener('close', (ev) => {
    log.info('close', { code: ev.code, reason: ev.reason || undefined });
    if (ev.code === 4403) {
      log.info('excluded', { reason: 'kick', code: ev.code });
      onExcluded('kick');
    }
  });

  return () => {
    log.debug('disconnect_called');
    ws.close();
  };
}