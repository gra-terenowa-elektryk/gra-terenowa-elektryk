import type { OutboxEntry } from '../outbox/types';
import type { FlushProcessedReply } from '../outbox/flush';

function formatPoints(points: number): string {
  if (points > 0) return `+${points} pkt`;
  if (points < 0) return `${points} pkt`;
  return '0 pkt';
}

export function feedbackFromFlush(
  kind: OutboxEntry['kind'],
  reply: FlushProcessedReply,
  storyUnlocked?: boolean,
  hasMoreSteps?: boolean,
): { title: string; description: string } {
  const accepted =
    reply.verification_status === 'accepted' ||
    reply.verification_status === 'auto_accepted';
  const points = reply.points_awarded ?? 0;

  if (kind === 'discovery') {
    if (accepted) {
      return {
        title: 'Miejsce potwierdzone',
        description: `${formatPoints(points)}. Możecie przejść do zadania.`,
      };
    }
    return {
      title: 'To jeszcze nie to miejsce',
      description: `${formatPoints(points)}. Sprawdźcie wskazówkę i spróbujcie ponownie.`,
    };
  }

  if (kind === 'task') {
    if (reply.verification_status === 'pending') {
      return {
        title: 'Zdjęcie wysłane',
        description:
          'Punkty zostaną doliczone po ocenie organizatora. Możecie czytać notatkę.',
      };
    }
    const storyTail =
      storyUnlocked && hasMoreSteps
        ? ' Przeczytajcie notatkę, potem przejdźcie do następnego punktu.'
        : storyUnlocked
          ? ' Przeczytajcie notatkę.'
          : '';
    if (accepted) {
      return {
        title: 'Poprawna odpowiedź',
        description: `${formatPoints(points)}.${storyTail}`,
      };
    }
    return {
      title: 'Niepoprawna odpowiedź',
      description: `${formatPoints(points)}. Możecie przejść dalej.${storyTail}`,
    };
  }

  return {
    title: accepted ? 'Zaliczone' : 'Bez punktów',
    description: formatPoints(points),
  };
}