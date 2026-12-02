import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import NetInfo from '@react-native-community/netinfo';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '../api/client';
import {
  fetchGamePack,
  fetchLeaderboard,
  listTeamSubmissions,
  postFinish,
  type LeaderboardEntry,
} from '../api/teams';
import { PrimaryButton } from '../components/PrimaryButton';
import { deviceCoords } from '../game/deviceCoords';
import { evaluateDiscoveryLocal } from '../game/geo';
import { gradeTaskLocal } from '../game/gradeTask';
import {
  allTasksDone,
  initLocalScoreFromPack,
  loadLocalScore,
  loadStepLocalState,
  mergeStepLocal,
  saveLocalScore,
  saveStepLocalState,
} from '../game/localPlay';
import { navigationTarget } from '../game/navigationTarget';
import {
  findCurrentStep,
  parseGamePack,
  type GamePack,
  type GamePackStep,
  type StepLocalState,
} from '../game/types';
import { flushOutbox } from '../outbox/flush';
import { appendOutbox, hasPendingOutbox, loadOutbox } from '../outbox/store';
import { connectTeamSocket } from '../realtime/teamSocket';
import { loadGamePack, saveGamePack } from '../storage/auth';
import { persistPhoto } from '../storage/photos';
import { colors, fonts, space, typography } from '../theme/tokens';
import { openMapsNavigation } from '../utils/openMaps';
import type { ExclusionReason } from './ExcludedScreen';
import { DiscoveryView } from './play/DiscoveryView';
import { FinishLocalView } from './play/FinishLocalView';
import { FinishOfficialView } from './play/FinishOfficialView';
import { PlayShell } from './play/PlayShell';
import type { StickyCta } from './play/playTypes';
import { ScoreBar } from './play/ScoreBar';
import { StoryView } from './play/StoryView';
import { TaskView } from './play/TaskView';
import { createLogger } from '../logging/logger';

const log = createLogger('game');
const logNet = createLogger('net');

type PlayScreenProps = {
  token: string;
  onExcluded: (reason: ExclusionReason) => void;
};

function nowIso(): string {
  return new Date().toISOString();
}

export function PlayScreen({ token, onExcluded }: PlayScreenProps) {
  const [pack, setPack] = useState<GamePack | null>(null);
  const [localSteps, setLocalSteps] = useState<Record<string, StepLocalState>>(
    {},
  );
  const [localScore, setLocalScore] = useState(0);
  const [pendingOutbox, setPendingOutbox] = useState(false);
  const [placeName, setPlaceName] = useState('');
  const [taskAnswer, setTaskAnswer] = useState('');
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [selectedMulti, setSelectedMulti] = useState<string[]>([]);
  const [matchRights, setMatchRights] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [finishResult, setFinishResult] = useState<{
    score: number;
    place: number;
  } | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isOnline, setIsOnline] = useState(true);

  const loadLeaderboard = useCallback(async () => {
    try {
      const res = await fetchLeaderboard(token);
      setLeaderboard(res.data);
    } catch {
      /* ranking tylko przy sieci */
    }
  }, [token]);

  const reload = useCallback(async () => {
    log.debug('play_reload_start');
    let raw = await loadGamePack();
    let parsed = parseGamePack(raw);
    if (!parsed) {
      try {
        const fresh = await fetchGamePack(token);
        await saveGamePack(fresh);
        raw = fresh;
        parsed = parseGamePack(fresh);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          onExcluded('kick');
          return;
        }
      }
    }
    if (!parsed) {
      log.warn('play_reload_no_pack');
      setPack(null);
      setLocalSteps({});
      return;
    }
    const stored = await loadStepLocalState();
    const merged: Record<string, StepLocalState> = { ...stored };
    for (const step of parsed.data.steps) {
      merged[step.checkpoint_id] = mergeStepLocal(
        step,
        stored[step.checkpoint_id],
      );
    }
    const score = await initLocalScoreFromPack(parsed);
    const scoreStored = await loadLocalScore();
    const mergedScore = Math.max(
      score,
      scoreStored ?? 0,
      parsed.data.team.score,
    );
    await saveLocalScore(mergedScore);
    const outbox = await loadOutbox();
    setPack(parsed);
    setLocalSteps(merged);
    setLocalScore(mergedScore);
    setPendingOutbox(hasPendingOutbox(outbox));
    void loadLeaderboard();
    log.debug('play_reload_done', {
      stepCount: parsed.data.steps.length,
      score: mergedScore,
      pendingOutbox: hasPendingOutbox(outbox),
    });
  }, [loadLeaderboard, onExcluded, token]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = Boolean(
        state.isConnected && state.isInternetReachable !== false,
      );
      logNet.info('connectivity_change', {
        isConnected: state.isConnected,
        isInternetReachable: state.isInternetReachable,
        online,
      });
      setIsOnline(online);
    });
    return () => unsubscribe();
  }, []);

  const currentStep = useMemo(() => {
    if (!pack) {
      return null;
    }
    return findCurrentStep(pack, localSteps);
  }, [pack, localSteps]);

  const stepLocal = useMemo(() => {
    if (!currentStep) {
      return undefined;
    }
    return mergeStepLocal(currentStep, localSteps[currentStep.checkpoint_id]);
  }, [currentStep, localSteps]);

  const scoring = pack?.data.scoring ?? {};
  const isResident = pack?.data.team.origin === 'resident';

  async function persistLocal(
    checkpointId: string,
    patch: Partial<StepLocalState>,
  ) {
    const next = {
      ...localSteps,
      [checkpointId]: {
        ...mergeStepLocal(
          pack!.data.steps.find((s) => s.checkpoint_id === checkpointId)!,
          localSteps[checkpointId],
        ),
        ...patch,
      },
    };
    setLocalSteps(next);
    await saveStepLocalState(next);
  }

  const handleSubmissionReviewed = useCallback(
    async (data: Record<string, unknown>) => {
      const submissionId = String(data.submission_id ?? '');
      const status = String(data.verification_status ?? '');
      const subs = await listTeamSubmissions(token);
      const row = subs.data.find((s) => s.id === submissionId);
      if (row?.task_id) {
        const checkpointId = row.checkpoint_id;
        const taskId = row.task_id;
        const steps = await loadStepLocalState();
        const packRaw = await loadGamePack();
        const parsed = parseGamePack(packRaw);
        const base = parsed?.data.steps.find(
          (s) => s.checkpoint_id === checkpointId,
        );
        if (base) {
          const stepState = mergeStepLocal(base, steps[checkpointId]);
          const pending = stepState.pendingPhotoTaskIds.filter(
            (id) => id !== taskId,
          );
          const completed = [...stepState.completedTaskIds];
          if (status === 'accepted' || status === 'auto_accepted') {
            if (!completed.includes(taskId)) {
              completed.push(taskId);
            }
          }
          if (status === 'rejected') {
            setMessage('Zdjęcie odrzucone — możesz wysłać ponownie.');
          }
          steps[checkpointId] = {
            ...stepState,
            pendingPhotoTaskIds: pending,
            completedTaskIds: completed,
          };
          await saveStepLocalState(steps);
          setLocalSteps(steps);
        }
      }
      const packFresh = await fetchGamePack(token);
      await saveGamePack(packFresh);
      if (typeof data.score === 'number') {
        await saveLocalScore(data.score);
        setLocalScore(data.score);
      }
      await reload();
    },
    [token, reload],
  );

  useEffect(() => {
    return connectTeamSocket(
      token,
      (envelope) => {
        if (envelope.event === 'submission.reviewed') {
          void handleSubmissionReviewed(envelope.data);
          return;
        }
        if (envelope.event === 'leaderboard.updated') {
          const rows = envelope.data.leaderboard;
          if (Array.isArray(rows)) {
            setLeaderboard(rows as LeaderboardEntry[]);
          } else {
            void loadLeaderboard();
          }
          return;
        }
        if (envelope.event === 'submission.created') {
          const score = envelope.data.score;
          if (typeof score === 'number') {
            void saveLocalScore(score);
            setLocalScore(score);
          }
        }
      },
      onExcluded,
    );
  }, [token, onExcluded, handleSubmissionReviewed, loadLeaderboard]);

  async function syncBox() {
    log.info('sync_start');
    setBusy(true);
    setMessage(null);
    try {
      const result = await flushOutbox(token);
      if (result.refreshedPack) {
        const fresh = await fetchGamePack(token);
        await saveGamePack(fresh);
        await reload();
      }
      const outbox = await loadOutbox();
      setPendingOutbox(hasPendingOutbox(outbox));
      const official = await loadLocalScore();
      if (official !== null) {
        setLocalScore(official);
      }
      if (result.errors.length) {
        setMessage(result.errors.join(' '));
      }
      log.info('sync_done', {
        refreshedPack: result.refreshedPack,
        errorCount: result.errors.length,
      });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        onExcluded('kick');
        return;
      }
      const msg = err instanceof ApiError ? err.message : 'Synchronizacja nie powiodła się.';
      log.error('sync_failed', { message: msg });
      setMessage(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleDiscover(step: GamePackStep) {
    setBusy(true);
    setMessage(null);
    try {
      log.info('action_discover', { checkpointId: step.checkpoint_id });
      const coords = await deviceCoords();
      if (step.confirm_by !== 'name' && coords === null) {
        setMessage(
          'Brak dostępu do lokalizacji. Włącz GPS albo wpisz nazwę, jeśli wolno.',
        );
        return;
      }
      const lat = coords?.lat ?? 0;
      const lng = coords?.lng ?? 0;
      const ok = evaluateDiscoveryLocal(
        step.confirm_by,
        placeName,
        step.place_name,
        lat,
        lng,
        step.lat,
        step.lng,
        step.radius_m,
      );
      if (!ok) {
        log.info('action_discover_failed', { checkpointId: step.checkpoint_id });
        setMessage('To jeszcze nie to miejsce — spróbuj ponownie.');
        return;
      }
      const clientId = Crypto.randomUUID();
      const discoveryGain = Number(scoring.discovery_base ?? 0);
      const nextScore = localScore + discoveryGain;
      setLocalScore(nextScore);
      await saveLocalScore(nextScore);
      await persistLocal(step.checkpoint_id, { discoveryConfirmed: true });
      await appendOutbox({
        clientSubmissionId: clientId,
        kind: 'discovery',
        status: 'pending',
        checkpointId: step.checkpoint_id,
        capturedAt: nowIso(),
        clientLat: lat,
        clientLng: lng,
        placeName: placeName.trim() || undefined,
      });
      setPendingOutbox(true);
      log.info('action_discover_queued', {
        checkpointId: step.checkpoint_id,
        clientSubmissionId: clientId,
      });
      void syncBox();
    } finally {
      setBusy(false);
    }
  }

  async function handleClue(step: GamePackStep, index: 1 | 2 | 3) {
    const local = stepLocal!;
    if (local.cluesUsed + 1 !== index) {
      return;
    }
    setBusy(true);
    const clientId = Crypto.randomUUID();
    log.info('action_clue', { checkpointId: step.checkpoint_id, clueIndex: index });
    const costKey = `clue_${index}_cost`;
    const cost = index < 3 ? Number(scoring[costKey] ?? 0) : 0;
    const nextScore = localScore - cost;
    setLocalScore(nextScore);
    await saveLocalScore(nextScore);
    const revealPatch: Partial<StepLocalState> = { cluesUsed: index };
    if (index === 1) {
      revealPatch.revealLetterMask = step.letter_mask;
    } else if (index === 2) {
      if (step.reveal_as === 'route') {
        revealPatch.revealLat = step.lat;
        revealPatch.revealLng = step.lng;
        revealPatch.revealRadiusM = step.radius_m;
      } else {
        revealPatch.revealPlaceName = step.place_name;
      }
    } else {
      revealPatch.revealExtraClue = step.extra_clue_text;
    }
    await persistLocal(step.checkpoint_id, revealPatch);
    await appendOutbox({
      clientSubmissionId: clientId,
      kind: 'clue',
      status: 'pending',
      checkpointId: step.checkpoint_id,
      capturedAt: nowIso(),
      clientLat: 0,
      clientLng: 0,
      clueIndex: index,
    });
    setPendingOutbox(true);
    setBusy(false);
    void syncBox();
  }

  async function handlePhotoTask(
    step: GamePackStep,
    task: GamePackStep['tasks'][0],
    fromGallery: boolean,
  ) {
    setBusy(true);
    setMessage(null);
    log.info('action_photo_task', {
      checkpointId: step.checkpoint_id,
      taskId: task.id,
      fromGallery,
    });
    const allowGallery = Boolean(task.task_config.allow_gallery);
    if (fromGallery && !allowGallery) {
      setMessage('Galeria jest wyłączona dla tego zadania.');
      setBusy(false);
      return;
    }

    const permission = fromGallery
      ? await ImagePicker.requestMediaLibraryPermissionsAsync()
      : await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setMessage('Brak uprawnień do aparatu lub galerii.');
      setBusy(false);
      return;
    }

    const result = fromGallery
      ? await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.85,
        })
      : await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.85,
        });

    if (result.canceled || !result.assets[0]) {
      setBusy(false);
      return;
    }

    const asset = result.assets[0];
    const clientId = Crypto.randomUUID();
    const coords = await deviceCoords();
    const lat = coords?.lat ?? 0;
    const lng = coords?.lng ?? 0;
    try {
      const savedUri = await persistPhoto(clientId, asset.uri);
      const local = stepLocal!;
      const pending = [...local.pendingPhotoTaskIds, task.id];
      await persistLocal(step.checkpoint_id, { pendingPhotoTaskIds: pending });
      await appendOutbox({
        clientSubmissionId: clientId,
        kind: 'task',
        status: 'pending',
        checkpointId: step.checkpoint_id,
        taskId: task.id,
        capturedAt: nowIso(),
        clientLat: lat,
        clientLng: lng,
        photoUri: savedUri,
        photoMimeType: asset.mimeType ?? 'image/jpeg',
      });
      setPendingOutbox(true);
      const afterLocal = { ...local, pendingPhotoTaskIds: pending };
      if (allTasksDone(step, afterLocal)) {
        await persistLocal(step.checkpoint_id, { storyUnlocked: true });
      }
      setMessage('Zdjęcie zapisane — wyślij przez synchronizację (punkty po akceptacji).');
      void syncBox();
    } catch {
      setMessage('Nie udało się zapisać zdjęcia.');
    } finally {
      setBusy(false);
    }
  }

  async function handleTask(step: GamePackStep, task: GamePackStep['tasks'][0]) {
    setBusy(true);
    setMessage(null);
    log.info('action_task', {
      checkpointId: step.checkpoint_id,
      taskId: task.id,
      taskType: task.task_type,
    });
    if (task.task_type === 'photo_upload') {
      setMessage('Użyj przycisku aparatu dla tego zadania.');
      setBusy(false);
      return;
    }
    if (
      task.task_type !== 'text_input' &&
      task.task_type !== 'single_choice' &&
      task.task_type !== 'multi_choice' &&
      task.task_type !== 'matching' &&
      task.task_type !== 'gps_only'
    ) {
      setMessage('Ten typ zadania nie jest jeszcze obsługiwany w aplikacji.');
      setBusy(false);
      return;
    }
    const matchPayload =
      task.task_type === 'matching'
        ? Object.entries(matchRights).map(([id, right]) => ({ id, right }))
        : undefined;
    const optionIds =
      task.task_type === 'multi_choice'
        ? selectedMulti
        : selectedOption
          ? [selectedOption]
          : undefined;
    const coords = await deviceCoords();
    if (task.task_type === 'gps_only' && coords === null) {
      setMessage('Brak dostępu do lokalizacji. Włącz GPS i spróbuj ponownie.');
      setBusy(false);
      return;
    }
    const lat = coords?.lat ?? 0;
    const lng = coords?.lng ?? 0;
    const ok = gradeTaskLocal(
      task,
      taskAnswer,
      optionIds,
      matchPayload,
      lat,
      lng,
      step.lat,
      step.lng,
      step.radius_m,
    );
    if (!ok) {
      log.info('action_task_failed', {
        checkpointId: step.checkpoint_id,
        taskId: task.id,
      });
      setMessage('Niepoprawna odpowiedź — spróbuj jeszcze raz.');
      setBusy(false);
      return;
    }
    const clientId = Crypto.randomUUID();
    const taskBase = Number(scoring.task_base ?? 0);
    const nextScore = localScore + taskBase;
    setLocalScore(nextScore);
    await saveLocalScore(nextScore);
    const local = stepLocal!;
    const completed = [...local.completedTaskIds, task.id];
    await persistLocal(step.checkpoint_id, {
      completedTaskIds: completed,
    });
    await appendOutbox({
      clientSubmissionId: clientId,
      kind: 'task',
      status: 'pending',
      checkpointId: step.checkpoint_id,
      taskId: task.id,
      capturedAt: nowIso(),
      clientLat: lat,
      clientLng: lng,
      answerText: task.task_type === 'text_input' ? taskAnswer : undefined,
      selectedOptionIds:
        task.task_type === 'single_choice' || task.task_type === 'multi_choice'
          ? optionIds
          : undefined,
      matches: task.task_type === 'matching' ? matchPayload : undefined,
    });
    setTaskAnswer('');
    setSelectedOption(null);
    setSelectedMulti([]);
    setMatchRights({});
    setPendingOutbox(true);
    const afterLocal = {
      ...local,
      completedTaskIds: completed,
    };
    if (allTasksDone(step, afterLocal)) {
      await persistLocal(step.checkpoint_id, { storyUnlocked: true });
    }
    setBusy(false);
    void syncBox();
  }

  function confirmSkipTasks(step: GamePackStep) {
    const skipCost = Number(scoring.task_skip_cost ?? 0);
    Alert.alert(
      'Pomiń zadania?',
      `Nierozwiązane zadania tego punktu zostaną zamknięte. Kara: ${skipCost} pkt.`,
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Pomiń zadania',
          style: 'destructive',
          onPress: () => {
            void handleSkipTasks(step);
          },
        },
      ],
    );
  }

  async function handleSkipTasks(step: GamePackStep) {
    setBusy(true);
    const clientId = Crypto.randomUUID();
    log.info('action_skip_tasks', { checkpointId: step.checkpoint_id });
    const skipCost = Number(scoring.task_skip_cost ?? 0);
    const nextScore = localScore - skipCost;
    setLocalScore(nextScore);
    await saveLocalScore(nextScore);
    await persistLocal(step.checkpoint_id, {
      tasksSkipped: true,
      storyUnlocked: true,
    });
    await appendOutbox({
      clientSubmissionId: clientId,
      kind: 'skip',
      status: 'pending',
      checkpointId: step.checkpoint_id,
      capturedAt: nowIso(),
      clientLat: 0,
      clientLng: 0,
    });
    setPendingOutbox(true);
    setBusy(false);
    void syncBox();
  }

  async function handleFinish() {
    setBusy(true);
    setMessage(null);
    log.info('action_finish_start');
    try {
      await syncBox();
      const res = await postFinish(token);
      log.info('action_finish_ok', { score: res.data.score, place: res.data.place });
      setFinishResult({
        score: res.data.score,
        place: res.data.place,
      });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        onExcluded('kick');
        return;
      }
      setMessage(err instanceof ApiError ? err.message : 'Finish nie powiódł się.');
    } finally {
      setBusy(false);
    }
  }

  if (!pack) {
    return (
      <View style={styles.centered}>
        <Text style={styles.muted}>Brak paczki gry.</Text>
      </View>
    );
  }

  if (finishResult) {
    return (
      <FinishOfficialView score={finishResult.score} place={finishResult.place} />
    );
  }

  if (currentStep && !stepLocal) {
    return (
      <View style={styles.centered}>
        <Text style={styles.muted}>Wczytywanie kroku…</Text>
      </View>
    );
  }

  if (!currentStep) {
    return (
      <FinishLocalView
        localScore={localScore}
        pendingOutbox={pendingOutbox}
        isOnline={isOnline}
        busy={busy}
        message={message}
        onSync={() => void syncBox()}
        onFinish={() => void handleFinish()}
      />
    );
  }

  const local = stepLocal!;
  const discovered = local.discoveryConfirmed;
  const openTasks = currentStep.tasks.filter(
    (t) =>
      !local.completedTaskIds.includes(t.id) &&
      !local.pendingPhotoTaskIds.includes(t.id),
  );
  const activeTask = openTasks[0];
  const storyVisible =
    local.storyUnlocked && allTasksDone(currentStep, local);

  const visitorReveal =
    pack.data.team.origin === 'visitor'
      ? currentStep.reveal_as === 'name'
        ? currentStep.place_name
        : `${currentStep.lat.toFixed(5)}, ${currentStep.lng.toFixed(5)} (r=${currentStep.radius_m} m)`
      : null;

  const nav = navigationTarget(currentStep, local, isResident);
  const officialRow = leaderboard.find(
    (entry) => entry.team_id === pack.data.team.id,
  );
  const officialPlace =
    officialRow && leaderboard.length > 0
      ? leaderboard.findIndex((e) => e.team_id === pack.data.team.id) + 1
      : null;

  let stickyCta: StickyCta | null = null;
  if (storyVisible) {
    stickyCta = {
      label: 'Następny punkt',
      onPress: () => {
        void reload();
      },
    };
  } else if (!discovered) {
    stickyCta = {
      label: currentStep.confirm_by === 'gps' ? 'Lokalizuj' : 'Potwierdź',
      onPress: () => {
        void handleDiscover(currentStep);
      },
    };
  } else if (activeTask) {
    if (activeTask.task_type === 'photo_upload') {
      stickyCta = {
        label: 'Zrób zdjęcie',
        onPress: () => {
          void handlePhotoTask(currentStep, activeTask, false);
        },
      };
    } else if (activeTask.task_type === 'gps_only') {
      stickyCta = {
        label: 'Lokalizuj',
        onPress: () => {
          void handleTask(currentStep, activeTask);
        },
      };
    } else {
      stickyCta = {
        label: 'Wyślij odpowiedź',
        onPress: () => {
          void handleTask(currentStep, activeTask);
        },
      };
    }
  }

  return (
    <PlayShell stickyCta={stickyCta} message={message} busy={busy}>
      <ScoreBar
        localScore={localScore}
        officialScore={officialRow?.score}
        officialPlace={officialPlace}
        isOnline={isOnline}
        pendingOutbox={pendingOutbox}
      />
      {!discovered ? (
        <DiscoveryView
          step={currentStep}
          local={local}
          isResident={Boolean(isResident)}
          visitorReveal={visitorReveal}
          placeName={placeName}
          onPlaceNameChange={setPlaceName}
          canNavigate={Boolean(nav && !discovered)}
          navigateDisabled={!isOnline || busy}
          onNavigate={() => {
            if (nav) {
              void openMapsNavigation(nav.lat, nav.lng, nav.label);
            }
          }}
          onClue={(index) => void handleClue(currentStep, index)}
          busy={busy}
        />
      ) : null}
      {discovered && activeTask && !storyVisible ? (
        <TaskView
          task={activeTask}
          taskAnswer={taskAnswer}
          onTaskAnswer={setTaskAnswer}
          selectedOption={selectedOption}
          selectedMulti={selectedMulti}
          onToggleOption={(id, multiple) => {
            if (multiple) {
              setSelectedMulti((current) =>
                current.includes(id)
                  ? current.filter((item) => item !== id)
                  : [...current, id],
              );
            } else {
              setSelectedOption(id);
            }
          }}
          matchRights={matchRights}
          onMatch={(id, right) =>
            setMatchRights((prev) => ({ ...prev, [id]: right }))
          }
          busy={busy}
          onGallery={() => void handlePhotoTask(currentStep, activeTask, true)}
          canSkip={Boolean(
            isResident &&
              discovered &&
              local.cluesUsed >= 3 &&
              openTasks.length > 0 &&
              !local.tasksSkipped,
          )}
          onSkip={() => confirmSkipTasks(currentStep)}
        />
      ) : null}
      {storyVisible ? <StoryView storyText={currentStep.story_text} /> : null}
      <PrimaryButton
        label="Synchronizuj skrzynkę"
        variant="secondary"
        loading={busy}
        onPress={() => void syncBox()}
      />
    </PlayShell>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.oat,
  },
  muted: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
    padding: space[300],
  },
});
