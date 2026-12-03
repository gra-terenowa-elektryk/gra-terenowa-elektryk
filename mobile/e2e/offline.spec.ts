import { expect, test } from '@playwright/test';
import { fillJoinForm, skipIntroScreens } from './helpers';

test('trasa offline, odświeżenie strony i trwały oficjalny wynik', async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  await skipIntroScreens(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let phase = 'ready';
  let score = 0;
  let discovered = false;
  let completed = false;
  let disconnected = false;
  const submissions: Record<string, unknown>[] = [];
  const team = () => ({
    id: 'team',
    team_name: 'Patrol Wisła',
    origin: 'resident',
    score,
    play_status: phase,
    points_to_visit: 1,
    status: 'active',
    current_index: completed ? 1 : 0,
  });
  const lobby = {
    id: 'lobby',
    status: 'active',
    game_title: 'Odkrywamy Płock',
    welcome_text: 'Witajcie na trasie.',
    rules_text: 'Dbajcie o bezpieczeństwo.',
  };
  const pack = () => ({
    data: {
      team: team(),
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
          clue_text: 'Tu obraduje rada miasta.',
          story_text: 'To historia płockiego ratusza.',
          extra_clue_text: 'Szukaj rynku.',
          letter_mask: 'R_t_sz',
          lat: 52.546,
          lng: 19.7,
          radius_m: 40,
          confirm_by: 'name',
          reveal_as: 'name',
          clues_used: 0,
          discovery_confirmed: discovered,
          discovery_points: discovered ? 5 : 0,
          tasks_skipped: false,
          story_unlocked: completed,
          task_states: completed
            ? [
                {
                  task_id: 'task',
                  verification_status: 'auto_accepted',
                  points_awarded: 5,
                  review_note: '',
                },
                {
                  task_id: 'photo',
                  verification_status: 'pending',
                  points_awarded: 0,
                  review_note: '',
                },
              ]
            : [],
          tasks: [
            {
              id: 'task',
              order: 0,
              prompt: 'Jak nazywa się miasto?',
              task_type: 'text_input',
              task_config: {
                accepted_answers: ['Płock'],
                case_sensitive: false,
                trim: true,
              },
            },
            {
              id: 'photo',
              order: 1,
              prompt: 'Pokaż miasto na zdjęciu.',
              task_type: 'photo_upload',
              task_config: {
                allow_gallery: true,
                requires_admin_approval: true,
              },
            },
          ],
        },
      ],
    },
  });
  await page.route('**/api/v1/**', async (route) => {
    if (disconnected) return route.abort('internetdisconnected');
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': '*',
          'Access-Control-Allow-Methods': '*',
        },
      });
    let body: unknown;
    if (path.endsWith('/teams/join'))
      body = { data: { access_token: 'test-team-token', team: team(), lobby } };
    else if (path.endsWith('/teams/session'))
      body = { team: team(), lobby, checkpoint_count: 1 };
    else if (path.endsWith('/teams/start')) {
      phase = 'playing';
      body = pack();
    } else if (path.endsWith('/teams/game')) body = pack();
    else if (path.endsWith('/teams/leaderboard'))
      body = {
        data: [
          {
            team_id: 'team',
            team_name: 'Patrol Wisła',
            score,
            play_status: phase,
            current_index: 0,
          },
        ],
      };
    else if (path.endsWith('/teams/submissions')) body = { data: submissions };
    else if (path.endsWith('/discover') || path.endsWith('/submissions')) {
      const multipart = route
        .request()
        .headers()
        ['content-type']?.startsWith('multipart/');
      const raw = route.request().postData() ?? '';
      const request = multipart
        ? {
            client_submission_id: raw.match(
              /name="client_submission_id"\r\n\r\n([^\r]+)/,
            )?.[1],
            captured_at: new Date().toISOString(),
          }
        : route.request().postDataJSON();
      const isDiscovery = path.endsWith('/discover');
      const old = submissions.find(
        (row) => row.client_submission_id === request.client_submission_id,
      );
      if (!old) {
        if (!multipart) score += 5;
        if (isDiscovery) discovered = true;
        else if (multipart) completed = true;
        submissions.push({
          id: request.client_submission_id,
          kind: isDiscovery ? 'discovery' : 'task',
          checkpoint_id: 'point',
          task_id: isDiscovery ? null : multipart ? 'photo' : 'task',
          client_submission_id: request.client_submission_id,
          verification_status: multipart ? 'pending' : 'auto_accepted',
          points_awarded: multipart ? 0 : 5,
          submitted_at: request.captured_at,
        });
      }
      body = {
        data: {
          submission_id: request.client_submission_id,
          client_submission_id: request.client_submission_id,
          verification_status: multipart ? 'pending' : 'auto_accepted',
          discovery_confirmed: discovered,
          discovery_points: 5,
          points_awarded: multipart ? 0 : 5,
          score,
          story_unlocked: completed,
        },
      };
    } else if (path.endsWith('/teams/finish')) {
      phase = 'finished';
      body = { data: { score, place: 1 } };
    } else
      return route.fulfill({
        status: 404,
        json: { error: { code: 'not_found', message: path } },
      });
    return route.fulfill({
      json: body,
      headers: { 'Access-Control-Allow-Origin': '*' },
    });
  });
  await page.goto('/');
  await fillJoinForm(page, 'ABC234', 'Patrol Wisła');
  await page
    .getByRole('button', { name: 'Rozpocznij grę', exact: true })
    .click();
  await expect(page.getByText('Tu obraduje rada miasta.')).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true);
  disconnected = true;
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Tu obraduje rada miasta.')).toBeVisible({
    timeout: 25000,
  });
  await page.getByRole('textbox', { name: 'Nazwa miejsca' }).fill('Ratusz');
  await page
    .getByRole('button', { name: 'Potwierdź miejsce', exact: true })
    .click();
  await page
    .getByRole('textbox', { name: 'Odpowiedź', exact: true })
    .fill('Płock');
  await page
    .getByRole('button', { name: 'Potwierdź odpowiedź', exact: true })
    .click();
  const chooserPromise = page.waitForEvent('filechooser');
  await page
    .getByRole('button', { name: 'Wybierz z galerii', exact: true })
    .click();
  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: 'ratusz.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJ1cAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await expect(page.getByText('To historia płockiego ratusza.')).toBeVisible();
  await page
    .getByRole('button', { name: 'Przejdź do podsumowania', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Zakończ i wyślij', exact: true }),
  ).toBeDisabled();
  await page.reload();
  await expect(page.getByText('Wszystkie punkty zamknięte')).toBeVisible({
    timeout: 25000,
  });
  disconnected = false;
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Synchronizuj', exact: true }).click();
  await expect.poll(() => submissions.length).toBe(3);
  await page
    .getByRole('button', { name: 'Zakończ i wyślij', exact: true })
    .click();
  await expect(
    page.getByText('Oficjalny wynik', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('10 pkt', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Dołącz do kolejnej gry', exact: true }),
  ).toBeDisabled();
  await expect(page.getByText(/Zdjęcia oczekujące na ocenę: 1/)).toBeVisible();
  await page.reload();
  await expect(
    page.getByText('Oficjalny wynik', { exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  // Cache zawiera wyłącznie publiczną powłokę aplikacji.
  const cached = await page.evaluate(async () =>
    (
      await Promise.all(
        (await caches.keys()).map(async (name) =>
          (await (await caches.open(name)).keys()).map(
            (request) => request.url,
          ),
        ),
      )
    ).flat(),
  );
  expect(cached.length).toBeGreaterThan(3);
  expect(
    cached.some(
      (url) => url.includes('/api/') || url.includes('test-team-token'),
    ),
  ).toBe(false);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('odrzucone zdjęcie po finish otwiera poprawę i umożliwia pominięcie gościowi', async ({
  page,
}) => {
  await skipIntroScreens(page);
  const cachedTeam = {
    id: 'team-review',
    team_name: 'Goście',
    origin: 'visitor',
    score: 10,
    play_status: 'finished',
    points_to_visit: 1,
    status: 'active',
    current_index: 1,
  };
  let skipped = false;
  const makePack = (cached = false) => ({
    data: {
      team: {
        ...cachedTeam,
        score: cached ? 10 : skipped ? 1 : 5,
        play_status: cached ? 'finished' : 'playing',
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
          checkpoint_id: 'review-point',
          position: 0,
          place_name: 'Ratusz',
          clue_text: 'Wskazówka',
          story_text: 'Historia miasta',
          extra_clue_text: '',
          letter_mask: 'R_t_sz',
          lat: 52.546,
          lng: 19.7,
          radius_m: 40,
          confirm_by: 'name',
          reveal_as: 'name',
          clues_used: 0,
          discovery_confirmed: true,
          discovery_points: 5,
          tasks_skipped: skipped,
          story_unlocked: cached || skipped,
          task_states: [
            {
              task_id: 'photo-review',
              verification_status: cached ? 'accepted' : 'rejected',
              points_awarded: cached ? 5 : 0,
              review_note: cached ? '' : 'Na zdjęciu nie widać ratusza.',
            },
          ],
          tasks: [
            {
              id: 'photo-review',
              order: 0,
              prompt: 'Zrób zdjęcie ratusza.',
              task_type: 'photo_upload',
              task_config: {
                allow_gallery: true,
                requires_admin_approval: true,
              },
            },
          ],
        },
      ],
    },
  });
  const cached = makePack(true);
  await page.addInitScript(
    ({ pack, team }) => {
      localStorage.setItem('play_onboarding_seen', '1');
      localStorage.setItem('team_access_token', 'review-token');
      localStorage.setItem('game_pack_json', JSON.stringify(pack));
      localStorage.setItem(
        'official_finish_json',
        JSON.stringify({ score: 10, place: 1 }),
      );
      localStorage.setItem(
        'step_local_state',
        JSON.stringify({
          'review-point': {
            discoveryConfirmed: true,
            cluesUsed: 0,
            storyUnlocked: true,
            storyRead: true,
            tasksSkipped: false,
            completedTaskIds: ['photo-review'],
            pendingPhotoTaskIds: [],
          },
        }),
      );
    },
    { pack: cached, team: cachedTeam },
  );
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const lobby = {
      id: 'review-lobby',
      status: 'active',
      game_title: 'Gra',
      welcome_text: '',
      rules_text: '',
    };
    let body: unknown;
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': '*',
          'Access-Control-Allow-Methods': '*',
        },
      });
    if (path.endsWith('/teams/session'))
      body = { team: makePack().data.team, lobby, checkpoint_count: 1 };
    else if (path.endsWith('/teams/game')) body = makePack();
    else if (path.endsWith('/teams/submissions')) body = { data: [] };
    else if (path.endsWith('/teams/leaderboard')) body = { data: [] };
    else if (path.endsWith('/skip-tasks')) {
      skipped = true;
      body = { data: { score: 1, tasks_skipped: true, story_unlocked: true } };
    } else
      return route.fulfill({
        status: 404,
        json: { error: { code: 'not_found', message: path } },
      });
    return route.fulfill({
      json: body,
      headers: { 'Access-Control-Allow-Origin': '*' },
    });
  });
  await page.goto('/');
  await expect(
    page.getByText('Zrób zdjęcie ratusza.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Zdjęcie wymaga poprawy: Na zdjęciu nie widać ratusza.'),
  ).toBeVisible();
  await expect(
    page.getByText('Oficjalny wynik', { exact: true }),
  ).not.toBeVisible();
  await page.getByRole('button', { name: 'Pomiń', exact: true }).click();
  await page
    .getByRole('button', { name: 'Pomiń zadania', exact: true })
    .click();
  await expect.poll(() => skipped).toBe(true);
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem('official_finish_json')),
    )
    .toBeNull();
});
