import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const api = 'http://127.0.0.1:8765/api/v1';
const headers = { Authorization: 'Bearer dev' };

function confirm(page: Page, name: string) {
  return page.getByRole('alertdialog').getByRole('button', { name, exact: true }).click();
}

async function makeGame(request: APIRequestContext, title = `Audyt ${crypto.randomUUID()}`) {
  const response = await request.post(`${api}/games`, { headers, data: { title } });
  expect(response.status()).toBe(201);
  const game = await response.json();
  const checkpointResponse = await request.post(`${api}/games/${game.id}/checkpoints`, {
    headers, data: { place_name: 'Stary Rynek', clue_text: 'Znajdź rynek', lat: 52.5464, lng: 19.7055, radius_m: 50 },
  });
  expect(checkpointResponse.status()).toBe(201);
  return { game, checkpoint: await checkpointResponse.json() };
}

async function makeLobby(request: APIRequestContext) {
  const { game, checkpoint } = await makeGame(request);
  const task = await request.post(`${api}/checkpoints/${checkpoint.id}/tasks`, { headers, data: { prompt: 'Hasło', task_type: 'text_input', task_config: { accepted_answers: ['Płock'] } } });
  expect(task.status()).toBe(201);
  expect((await request.post(`${api}/games/${game.id}/publish`, { headers })).ok()).toBeTruthy();
  const lobby = await (await request.post(`${api}/games/${game.id}/lobbies`, { headers })).json();
  const join = await request.post(`${api}/teams/join`, { data: { join_code: lobby.join_code, team_name: 'Drużyna testowa', origin: 'visitor' } });
  expect(join.status()).toBe(201);
  return { game, lobby, team: (await join.json()).data };
}

test('paginacja pozwala dotrzeć do 21. gry i zachowuje filtr', async ({ page, request }) => {
  const prefix = `Strony-${crypto.randomUUID().slice(0, 8)}`;
  for (let index = 0; index < 21; index++) {
    expect((await request.post(`${api}/games`, { headers, data: { title: `${prefix} ${index}` } })).status()).toBe(201);
  }
  await page.goto(`/?q=${prefix}`);
  await expect(page.getByText('Strona 1 z 2', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Następna', exact: true }).click();
  await expect(page.getByText('Strona 2 z 2', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Szukaj w tytule')).toHaveValue(prefix);
  await expect(page.getByRole('link', { name: new RegExp(`^${prefix}`) })).toHaveCount(1);
});

test('zapis opisu nie usuwa niezapisanej punktacji, zapis punktacji nie usuwa opisu', async ({ page, request }) => {
  const { game } = await makeGame(request);
  await page.goto(`/games/${game.id}/editor`);
  await page.getByLabel('Punkty za zadanie', { exact: true }).fill('17');
  await page.getByLabel('Tytuł', { exact: true }).fill('Zapisana metryka');
  await page.getByRole('button', { name: 'Zapisz opis i zasady' }).click();
  await confirm(page, 'Zapisz opis i zasady');
  await expect(page.getByText('Zapisano opis i zasady gry.')).toBeVisible();
  await expect(page.getByLabel('Punkty za zadanie', { exact: true })).toHaveValue('17');
  await page.getByLabel('Opis', { exact: true }).fill('Jeszcze niezapisany opis');
  await page.getByRole('button', { name: 'Zapisz punktację' }).click();
  await confirm(page, 'Zapisz punktację');
  await expect(page.getByText('Zapisano punktację.')).toBeVisible();
  await expect(page.getByLabel('Opis', { exact: true })).toHaveValue('Jeszcze niezapisany opis');
  await expect(page.getByRole('button', { name: 'Opublikuj grę' })).toBeDisabled();
  await page.getByRole('link', { name: 'Gra terenowa Panel organizatora' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Anuluj', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kreator gry', exact: true })).toBeVisible();
});

test('zdjęcie pobiera się nagłówkiem Bearer, kolejka czyta wszystkie strony i zachowuje notatkę odrzucenia', async ({ page, request }) => {
  const { game, lobby } = await makeLobby(request);
  const fileId = '00000000-0000-4000-8000-000000000001';
  const submissionId = '00000000-0000-4000-8000-000000000002';
  const row = { id: submissionId, team_id: 'team', team_name: 'Drużyna zdjęciowa', checkpoint_id: 'checkpoint', checkpoint_name: 'Rynek', task_id: 'task', task_prompt: 'Zrób zdjęcie', task_type: 'photo_upload', kind: 'task', verification_status: 'pending', photo_url: `/api/v1/uploads/${fileId}`, photo_content_type: 'image/png', points_awarded: 0, review_note: '', submitted_at: new Date().toISOString(), reviewed_at: null };
  let pageTwoSeen = false;
  let authorizedImage = false;
  let note = '';
  await page.route(`**/lobbies/${lobby.id}/submissions?*`, route => {
    const pageNumber = Number(new URL(route.request().url()).searchParams.get('page') ?? 1);
    if (pageNumber === 2) pageTwoSeen = true;
    return route.fulfill({ json: { data: pageNumber === 2 ? [row] : [], meta: { page: pageNumber, per_page: 100, total: 101, total_pages: 2 } } });
  });
  await page.route(`**/uploads/${fileId}`, route => {
    authorizedImage = route.request().headers().authorization === 'Bearer dev' && !route.request().url().includes('admin_token');
    return route.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lZkAAAAASUVORK5CYII=', 'base64') });
  });
  await page.route(`**/submissions/${submissionId}/reject`, route => {
    note = route.request().postDataJSON().review_note;
    return route.fulfill({ json: { ...row, verification_status: 'rejected' } });
  });
  await page.goto(`/games/${game.id}/lobbies/${lobby.id}/queue`);
  await expect(page.getByRole('img', { name: 'Zdjęcie od Drużyna zdjęciowa' })).toBeVisible();
  expect(pageTwoSeen).toBeTruthy();
  expect(authorizedImage).toBeTruthy();
  await page.getByLabel('Punkty (puste = domyślna wartość gry)').fill('1.5');
  await page.getByRole('button', { name: 'Akceptuj', exact: true }).click();
  await expect(page.getByText('Wpisz nieujemną całkowitą liczbę punktów.')).toBeVisible();
  await page.getByRole('button', { name: 'Odrzuć', exact: true }).click();
  await page.getByLabel('Powód odrzucenia (opcjonalnie)').fill('Nie widać punktu');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Odrzuć', exact: true }).click();
  await expect(page.getByText('Brak oczekujących zdjęć.')).toBeVisible();
  expect(note).toBe('Nie widać punktu');
});

test('autor dodaje trzecią odpowiedź i zaznacza poprawne opcje bez wpisywania identyfikatorów', async ({ page, request }) => {
  const { game, checkpoint } = await makeGame(request);
  await page.goto(`/games/${game.id}/editor/checkpoints/${checkpoint.id}`);
  await page.getByRole('button', { name: 'Dodaj zadanie' }).click();
  await page.getByLabel('Typ', { exact: true }).click();
  await page.getByRole('option', { name: 'Wiele odpowiedzi', exact: true }).click();
  await page.getByLabel('Treść pytania', { exact: true }).fill('Wybierz dwa miasta');
  await page.getByLabel('Odpowiedź 1', { exact: true }).fill('Płock');
  await page.getByLabel('Odpowiedź 2', { exact: true }).fill('Wisła');
  await page.getByRole('button', { name: /Dodaj odpowiedź/ }).click();
  await page.getByLabel('Odpowiedź 3', { exact: true }).fill('Warszawa');
  await page.getByLabel('Poprawna odpowiedź', { exact: true }).nth(2).check();
  await page.getByRole('button', { name: 'Zapisz zadanie' }).click();
  await confirm(page, 'Zapisz zadanie');
  await expect(page.getByRole('button', { name: 'Zapisz zadanie' })).toBeHidden();
  await expect(page.getByText('Wybierz dwa miasta', { exact: true })).toBeVisible();
  const result = await (await request.get(`${api}/checkpoints/${checkpoint.id}/tasks`, { headers })).json();
  expect(result.data[0].task_config.options).toHaveLength(3);
  expect(result.data[0].task_config.correct_option_ids).toHaveLength(2);
});

test('autor dodaje trzecią parę i zapisuje dopasowania', async ({ page, request }) => {
  const { game, checkpoint } = await makeGame(request);
  await page.goto(`/games/${game.id}/editor/checkpoints/${checkpoint.id}`);
  await page.getByRole('button', { name: 'Dodaj zadanie' }).click();
  await page.getByLabel('Typ', { exact: true }).click();
  await page.getByRole('option', { name: 'Łączenie par', exact: true }).click();
  await page.getByLabel('Treść pytania', { exact: true }).fill('Połącz miasta z rzekami');
  await page.getByRole('button', { name: /Dodaj parę/ }).click();
  for (let index = 1; index <= 3; index++) {
    await page.getByLabel(`Para ${index}: hasło`, { exact: true }).fill(`Miasto ${index}`);
    await page.getByLabel(`Para ${index}: dopasowanie`, { exact: true }).fill(`Rzeka ${index}`);
  }
  await page.getByRole('button', { name: 'Zapisz zadanie' }).click();
  await confirm(page, 'Zapisz zadanie');
  await expect(page.getByRole('button', { name: 'Zapisz zadanie' })).toBeHidden();
  await expect(page.getByText('3 par', { exact: false })).toBeVisible();
  const result = await (await request.get(`${api}/checkpoints/${checkpoint.id}/tasks`, { headers })).json();
  expect(result.data[0].task_config.pairs).toHaveLength(3);
});

test('oficjalny ranking bierze kolejność serwera, raport CSV pobiera się z Bearer', async ({ page, request }) => {
  const { game, lobby } = await makeLobby(request);
  expect((await request.post(`${api}/lobbies/${lobby.id}/start`, { headers })).ok()).toBeTruthy();
  await page.route(`**/lobbies/${lobby.id}/leaderboard`, route => route.fulfill({ json: { data: [
    { team_id: 'first', team_name: 'Pierwsza z API', score: 11, closed_steps: 2, joined_at: new Date().toISOString() },
    { team_id: 'second', team_name: 'Druga z API', score: 10, closed_steps: 1, joined_at: new Date().toISOString() },
  ] } }));
  await page.goto(`/games/${game.id}/lobbies/${lobby.id}`);
  const ranking = page.getByRole('heading', { name: 'Ranking', exact: true }).locator('..').locator('..');
  await expect(ranking.getByRole('listitem').first()).toContainText('Pierwsza z API');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Pobierz raport CSV' }).click();
  expect((await download).suggestedFilename()).toBe(`raport-erasmus-${lobby.id}.csv`);
  await page.getByRole('button', { name: 'Zakończ lobby', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Anuluj', exact: true }).click();
  expect((await (await request.get(`${api}/lobbies/${lobby.id}`, { headers })).json()).status).toBe('active');
});

test('kopia opublikowanej gry jest niezależnym szkicem i nie przenosi uczestników', async ({ page, request }) => {
  const { game, lobby } = await makeLobby(request);
  const source = await (await request.get(`${api}/games/${game.id}`, { headers })).json();
  await page.goto(`/games/${game.id}/editor`);
  await expect(page.getByRole('button', { name: 'Utwórz kopię gry', exact: true })).toBeEnabled();
  await page.getByLabel('Opis', { exact: true }).fill('Niezapisana zmiana');
  await expect(page.getByRole('button', { name: 'Utwórz kopię gry', exact: true })).toBeDisabled();
  await page.getByLabel('Opis', { exact: true }).fill(source.description);
  await page.getByRole('button', { name: 'Utwórz kopię gry', exact: true }).click();
  await confirm(page, 'Utwórz kopię gry');
  await expect(page).not.toHaveURL(new RegExp(`/games/${game.id}/editor$`));
  await expect(page.getByRole('heading', { name: 'Kreator gry', exact: true })).toBeVisible();
  const copiedId = new URL(page.url()).pathname.split('/')[2];
  const copied = await (await request.get(`${api}/games/${copiedId}`, { headers })).json();
  expect(copied.status).toBe('draft');
  expect(copied.checkpoints).toHaveLength(source.checkpoints.length);
  expect(copied.checkpoints[0].id).not.toBe(source.checkpoints[0].id);
  expect(copied.checkpoints[0].tasks[0].id).not.toBe(source.checkpoints[0].tasks[0].id);
  expect(copied.checkpoints[0].tasks[0].task_config).toEqual(source.checkpoints[0].tasks[0].task_config);
  expect((await (await request.get(`${api}/games/${copiedId}/lobbies`, { headers })).json()).data).toHaveLength(0);
  const update = await request.patch(`${api}/games/${copiedId}/checkpoints/${copied.checkpoints[0].id}`, { headers, data: { place_name: 'Punkt nowej edycji' } });
  expect(update.ok()).toBeTruthy();
  expect((await update.json()).checkpoint.place_name).toBe('Punkt nowej edycji');
  const original = await (await request.get(`${api}/games/${game.id}`, { headers })).json();
  expect(original.checkpoints[0].place_name).toBe(source.checkpoints[0].place_name);
  expect(original.status).toBe('published');
  expect((await (await request.get(`${api}/lobbies/${lobby.id}/teams`, { headers })).json()).data).toHaveLength(1);
});

test('historyczna gra pyta o fork przy zapisie i archiwizuje oryginał', async ({ page, request }) => {
  const { game, lobby, team } = await makeLobby(request);
  expect((await request.post(`${api}/lobbies/${lobby.id}/start`, { headers })).ok()).toBeTruthy();
  expect((await request.post(`${api}/teams/start`, { headers: { Authorization: `Bearer ${team.access_token}` } })).ok()).toBeTruthy();
  expect((await request.post(`${api}/lobbies/${lobby.id}/finish`, { headers })).ok()).toBeTruthy();
  await page.goto(`/games/${game.id}/editor`);
  await page.getByLabel('Tytuł', { exact: true }).fill('Zmiana w kopii');
  await page.getByRole('button', { name: 'Zapisz opis i zasady' }).click();
  await confirm(page, 'Zapisz opis i zasady');
  await confirm(page, 'Zapisz w kopii');
  await expect(page).not.toHaveURL(new RegExp(`/games/${game.id}/editor$`));
  const copyId = new URL(page.url()).pathname.split('/')[2];
  await expect(page.getByLabel('Tytuł', { exact: true })).toHaveValue('Zmiana w kopii');
  const source = await (await request.get(`${api}/games/${game.id}`, { headers })).json();
  expect(source.status).toBe('archived');
  const archivedList = await (await request.get(`${api}/games?status=archived`, { headers })).json();
  expect(archivedList.data.some((row: { id: string }) => row.id === game.id)).toBeTruthy();
  const copy = await (await request.get(`${api}/games/${copyId}`, { headers })).json();
  expect(copy.status).toBe('draft');
  expect(copy.title).toBe('Zmiana w kopii');
});

test('błąd moderacji jest widoczny wewnątrz otwartego dialogu', async ({ page, request }) => {
  const { game, lobby } = await makeLobby(request);
  await page.route('**/teams/*/kick', route => route.fulfill({ status: 409, json: { error: { code: 'team_not_active', message: 'Drużyna została już wykluczona.' } } }));
  await page.goto(`/games/${game.id}/lobbies/${lobby.id}`);
  await page.getByRole('button', { name: 'Wyrzuć', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Wyrzuć', exact: true }).click();
  await expect(page.getByRole('alertdialog').getByRole('alert')).toHaveText('Drużyna została już wykluczona.');
});

test('wylogowanie wymaga ponownego tokenu i nie zapisuje go w localStorage', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Wyloguj', exact: true }).click();
  await confirm(page, 'Wyloguj');
  await expect(page.getByLabel('Token organizatora')).toBeVisible();
  await page.getByLabel('Token organizatora').fill('dev');
  await page.getByRole('button', { name: 'Otwórz panel', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Lista gier', exact: true })).toBeVisible();
  expect(await page.evaluate(() => Object.values(localStorage))).not.toContain('dev');
});

test('panel mieści się na telefonie i desktopie, nieznany adres ma drogę powrotu', async ({ page, request }) => {
  const { game, checkpoint } = await makeGame(request, 'BardzoDługaNazwaBezSpacji'.repeat(4));
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Lista gier', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    await page.goto(`/games/${game.id}/editor/checkpoints/${checkpoint.id}`);
    await expect(page.getByRole('heading', { name: 'Formularz punktu', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    await page.screenshot({ path: `test-results/punkt-${width}.png`, fullPage: true });
  }
  await page.goto('/nieistniejaca-strona');
  await expect(page.getByRole('heading', { name: 'Nie znaleziono strony' })).toBeVisible();
  await page.getByRole('link', { name: 'Przejdź do listy gier', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Lista gier', exact: true })).toBeVisible();
});
