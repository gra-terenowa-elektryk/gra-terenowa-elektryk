import assert from 'node:assert/strict';
import test from 'node:test';
import { createOutboxStore } from '../src/outbox/queue';
import type { OutboxEntry } from '../src/outbox/types';
import { projectProgress } from '../src/game/progress';
import {
  findCurrentStep,
  type GamePack,
  type GamePackTask,
} from '../src/game/types';
import { gradeTaskLocal } from '../src/game/gradeTask';
import { distanceM, evaluateDiscoveryLocal } from '../src/game/geo';
import { parseJoinCode } from '../src/utils/parseJoinCode';
import { exclusionReasonForEnvelope } from '../src/realtime/teamSocket';

const entry = (id: string, patch: Partial<OutboxEntry> = {}): OutboxEntry => ({
  clientSubmissionId: id,
  checkpointId: 'point',
  kind: 'discovery',
  status: 'pending',
  capturedAt: '2026-12-02T10:00:00Z',
  clientLat: 0,
  clientLng: 0,
  ...patch,
});
const pack = (): GamePack => ({
  data: {
    team: {
      id: 'team',
      team_name: 'Test',
      origin: 'resident',
      score: 0,
      play_status: 'playing',
      points_to_visit: 1,
      status: 'active',
      current_index: 0,
    },
    scoring: {
      discovery_base: 5,
      task_base: 5,
      clue_1_cost: 1,
      clue_2_cost: 2,
      task_skip_cost: 4,
    },
    steps: [
      {
        checkpoint_id: 'point',
        position: 0,
        place_name: 'Ratusz',
        clue_text: 'Wskazówka',
        story_text: 'Historia',
        extra_clue_text: 'Trzecia',
        letter_mask: 'R_t_sz',
        lat: 52.546,
        lng: 19.7,
        radius_m: 40,
        confirm_by: 'either',
        reveal_as: 'route',
        clues_used: 0,
        discovery_confirmed: false,
        discovery_points: 0,
        tasks_skipped: false,
        story_unlocked: false,
        tasks: [
          {
            id: 'task',
            order: 0,
            prompt: '?',
            task_type: 'text_input',
            task_config: { accepted_answers: ['Płock'] },
          },
        ],
      },
    ],
  },
});

function fakeStorage(initial: string | null = null) {
  let value = initial;
  return {
    async getItem() {
      await new Promise((resolve) => setTimeout(resolve, 1));
      return value;
    },
    async setItem(_key: string, next: string) {
      await new Promise((resolve) => setTimeout(resolve, 1));
      value = next;
    },
  };
}

test('równoległe dopisanie i potwierdzenie nie gubią wpisów', async () => {
  const store = createOutboxStore(fakeStorage());
  await store.append(entry('a'));
  await Promise.all([
    store.append(entry('b')),
    store.update('a', { status: 'acked' }),
    store.append(entry('c')),
  ]);
  const rows = await store.load();
  assert.equal(rows.length, 3);
  assert.equal(rows[0].status, 'acked');
});
test('wpis przerwany podczas wysyłki wraca do pending z tym samym UUID', async () => {
  const store = createOutboxStore(
    fakeStorage(JSON.stringify([entry('retry', { status: 'uploading' })])),
  );
  await store.recover();
  assert.deepEqual(await store.load(), [entry('retry')]);
});
test('powtórny UUID nie tworzy drugiego wpisu', async () => {
  const store = createOutboxStore(fakeStorage());
  await Promise.all([store.append(entry('a')), store.append(entry('a'))]);
  assert.equal((await store.load()).length, 1);
});
test('niepoprawny zapis nie jest po cichu kasowany', async () => {
  const store = createOutboxStore(fakeStorage('{broken'));
  await assert.rejects(store.load());
});
test('kolejność zachowuje dopisanie nawet po cofnięciu zegara telefonu', async () => {
  const store = createOutboxStore(fakeStorage());
  await store.append(entry('first', { capturedAt: '2026-12-02' }));
  await store.append(entry('second', { capturedAt: '2026-12-01' }));
  assert.deepEqual(
    (await store.load()).map((row) => row.clientSubmissionId),
    ['first', 'second'],
  );
});
test('lokalny wynik zawiera kary i nie jest podnoszony przez Math.max', () => {
  const result = projectProgress(
    pack(),
    [
      entry('hint1', { kind: 'clue', clueIndex: 1 }),
      entry('hint2', { kind: 'clue', clueIndex: 2 }),
      entry('discover'),
    ],
    {},
  );
  assert.equal(result.score, -3);
  assert.equal(result.steps.point.revealLetterMask, 'R_t_sz');
  assert.equal(result.steps.point.revealLat, 52.546);
});
test('zatwierdzone działanie nie dodaje ponownie punktów do wyniku serwera', () => {
  const p = pack();
  p.data.team.score = 5;
  p.data.steps[0].discovery_confirmed = true;
  assert.equal(
    projectProgress(p, [entry('a', { status: 'acked' })], {}).score,
    5,
  );
});
test('notatka jest widoczna przed przejściem do kolejnego kroku', () => {
  const p = pack();
  const result = projectProgress(
    p,
    [entry('a'), entry('b', { kind: 'task', taskId: 'task' })],
    {},
  );
  assert.equal(result.steps.point.storyUnlocked, true);
  assert.equal(findCurrentStep(p, result.steps)?.checkpoint_id, 'point');
  result.steps.point.storyRead = true;
  assert.equal(findCurrentStep(p, result.steps), null);
});
test('błędna odpowiedź auto-oceniana odblokowuje notatkę', () => {
  const p = pack();
  p.data.steps[0].discovery_confirmed = true;
  p.data.steps[0].task_states = [
    {
      task_id: 'task',
      verification_status: 'rejected',
      points_awarded: 0,
      review_note: '',
    },
  ];
  const result = projectProgress(p, [], {});
  assert.equal(result.steps.point.storyUnlocked, true);
  assert.deepEqual(result.steps.point.completedTaskIds, ['task']);
});
test('odrzucone zdjęcie otwiera zadanie i cofa przeczytanie notatki', () => {
  const p = pack();
  p.data.steps[0].discovery_confirmed = true;
  p.data.steps[0].story_unlocked = true;
  p.data.steps[0].tasks = [
    {
      id: 'task',
      order: 0,
      prompt: 'Zdjęcie',
      task_type: 'photo_upload',
      task_config: { requires_admin_approval: true },
    },
  ];
  const result = projectProgress(
    p,
    [
      entry('photo', {
        kind: 'task',
        taskId: 'task',
        status: 'acked',
        photoUri: 'file:test.jpg',
        verificationStatus: 'pending',
      }),
    ],
    {
      point: {
        discoveryConfirmed: true,
        cluesUsed: 0,
        tasksSkipped: false,
        storyUnlocked: true,
        storyRead: true,
        completedTaskIds: [],
        pendingPhotoTaskIds: ['task'],
      },
    },
    [
      {
        id: 'submission',
        kind: 'task',
        task_id: 'task',
        checkpoint_id: 'point',
        client_submission_id: 'photo',
        verification_status: 'rejected',
        points_awarded: 0,
        submitted_at: '',
      },
    ],
  );
  assert.equal(result.steps.point.storyUnlocked, false);
  assert.equal(result.steps.point.storyRead, false);
  assert.deepEqual(result.steps.point.pendingPhotoTaskIds, []);
});
test('łączenie par nie zależy od kolejności kluczy odpowiedzi', () => {
  const task = {
    id: 'matching',
    order: 0,
    prompt: '?',
    task_type: 'matching',
    task_config: {
      pairs: [
        { id: 'a', right: 'A' },
        { id: 'b', right: 'B' },
      ],
    },
  } as GamePackTask;
  assert.equal(
    gradeTaskLocal(
      task,
      undefined,
      undefined,
      [
        { id: 'b', right: 'B' },
        { id: 'a', right: 'A' },
      ],
      0,
      0,
      0,
      0,
      10,
    ),
    true,
  );
  assert.equal(
    gradeTaskLocal(
      task,
      undefined,
      undefined,
      [
        { id: 'a', right: 'A' },
        { id: 'a', right: 'A' },
      ],
      0,
      0,
      0,
      0,
      10,
    ),
    false,
  );
});
test('wielokrotny wybór odrzuca duplikaty i pusty klucz', () => {
  const task = {
    id: 'multi',
    order: 0,
    prompt: '?',
    task_type: 'multi_choice',
    task_config: { correct_option_ids: ['a'] },
  } as GamePackTask;
  assert.equal(
    gradeTaskLocal(task, undefined, ['a', 'a'], undefined, 0, 0, 0, 0, 10),
    false,
  );
});
test('kod z URL zachowuje małe nazwy parametrów i nie bierze fragmentu słowa', () => {
  assert.equal(
    parseJoinCode('https://example.org/join?join_code=ABC234'),
    'ABC234',
  );
  assert.equal(parseJoinCode('kod: ABC234'), 'ABC234');
  assert.equal(parseJoinCode('ABCDEFGH'), null);
});
test('odkrycie nazwą działa bez GPS, odległość antypodów pozostaje skończona', () => {
  assert.equal(
    evaluateDiscoveryLocal(
      'either',
      ' ratusz ',
      'Ratusz',
      0,
      0,
      52.5,
      19.7,
      40,
    ),
    true,
  );
  assert.ok(Number.isFinite(distanceM(45, 0, -45, 180)));
});

test('stan zadania w paczce ma pierwszeństwo nad nieaktualnym cache zgłoszeń', () => {
  const p = pack();
  p.data.steps[0].discovery_confirmed = true;
  p.data.steps[0].story_unlocked = true;
  p.data.steps[0].tasks = [
    {
      id: 'task',
      order: 0,
      prompt: 'Zdjęcie',
      task_type: 'photo_upload',
      task_config: { requires_admin_approval: true },
    },
  ];
  p.data.steps[0].task_states = [
    {
      task_id: 'task',
      verification_status: 'rejected',
      points_awarded: 0,
      review_note: 'Nie widać punktu.',
    },
  ];
  const result = projectProgress(
    p,
    [
      entry('photo', {
        kind: 'task',
        taskId: 'task',
        status: 'acked',
        photoUri: 'idb-photo:photo',
        verificationStatus: 'pending',
      }),
    ],
    {},
    [
      {
        id: 'old',
        kind: 'task',
        task_id: 'task',
        checkpoint_id: 'point',
        client_submission_id: 'photo',
        verification_status: 'pending',
        points_awarded: 0,
        submitted_at: '',
      },
    ],
  );
  assert.equal(result.steps.point.storyUnlocked, false);
  assert.deepEqual(result.steps.point.pendingPhotoTaskIds, []);
});
test('kick innej drużyny nie wyklucza własnej sesji', () => {
  assert.equal(
    exclusionReasonForEnvelope(
      'lobby.team_kicked',
      { team_id: 'other' },
      'own',
    ),
    null,
  );
  assert.equal(
    exclusionReasonForEnvelope(
      'lobby.team_blocked',
      { team_id: 'other' },
      'own',
    ),
    null,
  );
  assert.equal(
    exclusionReasonForEnvelope(
      'lobby.team_kicked',
      { team_id: 'own' },
      'own',
    ),
    'kick',
  );
  assert.equal(
    exclusionReasonForEnvelope(
      'lobby.team_blocked',
      { team_id: 'own' },
      'own',
    ),
    'block',
  );
  assert.equal(
    exclusionReasonForEnvelope(
      'lobby.team_removed',
      { team_id: 'own' },
      'own',
    ),
    'removed',
  );
  assert.equal(
    exclusionReasonForEnvelope(
      'lobby.team_kicked',
      { team_id: 'own' },
      null,
    ),
    null,
  );
});

test('gość może pominąć trudne zadanie z karą i przeczytać historię', () => {
  const p = pack();
  p.data.team.origin = 'visitor';
  const result = projectProgress(
    p,
    [entry('discover'), entry('skip', { kind: 'skip' })],
    {},
  );
  assert.equal(result.steps.point.storyUnlocked, true);
  assert.equal(result.score, -4);
});
