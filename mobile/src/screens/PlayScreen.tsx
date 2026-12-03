import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import { ApiError } from '../api/client';
import {
  fetchGamePack,
  fetchLeaderboard,
  listTeamSubmissions,
  postFinish,
  type LeaderboardEntry,
  type TeamSubmissionRow,
} from '../api/teams';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { deviceCoords } from '../game/deviceCoords';
import { feedbackFromFlush } from '../game/submissionFeedback';
import {
  validateDiscoveryInput,
  validateTaskInput,
} from '../game/validateTaskInput';
import { loadStepLocalState, saveStepLocalState } from '../game/localPlay';
import { navigationTarget } from '../game/navigationTarget';
import { packHasRejectedPhotoTask, projectProgress } from '../game/progress';
import {
  findCurrentStep,
  parseGamePack,
  type GamePack,
  type GamePackStep,
  type StepLocalState,
} from '../game/types';
import { flushOutbox } from '../outbox/flush';
import { appendOutbox, hasPendingOutbox, loadOutbox } from '../outbox/store';
import type { OutboxEntry } from '../outbox/types';
import { connectTeamSocket } from '../realtime/teamSocket';
import { loadGamePack, saveGamePack } from '../storage/auth';
import { persistPhoto } from '../storage/photos';
import { currentSessionEpoch } from '../storage/sessionEpoch';
import { colors, fonts, typography } from '../theme/tokens';
import { openMapsNavigation } from '../utils/openMaps';
import type { ExclusionReason } from './ExcludedScreen';
import { DiscoveryView } from './play/DiscoveryView';
import { FinishLocalView } from './play/FinishLocalView';
import { FinishOfficialView } from './play/FinishOfficialView';
import { PlayLoading } from './play/PlayLoading';
import { hasSeenPlayIntro, markPlayIntroSeen, PlayOnboarding } from './play/PlayOnboarding';
import { PlayResultDialog } from './play/PlayResultDialog';
import { PlayShell } from './play/PlayShell';
import type { StickyCta } from './play/playTypes';
import { ScoreBar } from './play/ScoreBar';
import { StoryView } from './play/StoryView';
import { TaskView } from './play/TaskView';

type Props = {
  token: string;
  onExcluded: (reason: ExclusionReason) => void;
  onLeave: () => void;
};
const SUBMISSIONS_KEY = 'server_submissions_json';
const FINISH_KEY = 'official_finish_json';

export function PlayScreen({ token, onExcluded, onLeave }: Props) {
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
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [introReady, setIntroReady] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [finishResult, setFinishResult] = useState<{
    score: number;
    place: number;
  } | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isOnline, setIsOnline] = useState(false);
  const [clueDialog, setClueDialog] = useState<{
    index: 1 | 2 | 3;
    cost: number;
  } | null>(null);
  const [skipDialogOpen, setSkipDialogOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [resultDialog, setResultDialog] = useState<{
    title: string;
    description: string;
  } | null>(null);
  const skipStepRef = useRef<GamePackStep | null>(null);
  const actionLock = useRef(false);
  const syncLock = useRef(false);
  const teamIdRef = useRef<string | null>(null);
  const sessionEpoch = useRef(currentSessionEpoch());
  const assertSession = useCallback(() => {
    if (sessionEpoch.current !== currentSessionEpoch())
      throw new Error('Sesja drużyny została zakończona.');
  }, []);

  const reportError = useCallback(
    (error: unknown) => {
      if (
        error instanceof ApiError &&
        (error.status === 401 || error.status === 403)
      )
        onExcluded('kick');
      else
        setMessage(
          error instanceof Error
            ? error.message
            : 'Operacja nie powiodła się. Spróbuj ponownie.',
        );
    },
    [onExcluded],
  );

  useEffect(() => {
    let active = true;
    void hasSeenPlayIntro()
      .then((seen) => {
        if (!active) return;
        setShowIntro(!seen);
        setIntroReady(true);
      })
      .catch(() => {
        if (active) setIntroReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const reload = useCallback(async () => {
    const parsed = parseGamePack(await loadGamePack());
    if (!parsed)
      throw new Error(
        'Nie udało się wczytać zapisanej trasy. Połącz się z internetem i spróbuj ponownie.',
      );
    const [remembered, entries, rawSubmissions, rawFinish] = await Promise.all([
      loadStepLocalState(),
      loadOutbox(),
      AsyncStorage.getItem(SUBMISSIONS_KEY),
      AsyncStorage.getItem(FINISH_KEY),
    ]);
    const submissions = rawSubmissions
      ? (JSON.parse(rawSubmissions) as TeamSubmissionRow[])
      : [];
    const progress = projectProgress(parsed, entries, remembered, submissions);
    setPack(parsed);
    teamIdRef.current = parsed.data.team.id;
    setLocalSteps(progress.steps);
    setLocalScore(progress.score);
    setPendingOutbox(hasPendingOutbox(entries));
    if (rawFinish && parsed && packHasRejectedPhotoTask(parsed)) {
      await AsyncStorage.removeItem(FINISH_KEY);
      setFinishResult(null);
    } else if (rawFinish) {
      setFinishResult(JSON.parse(rawFinish));
    }
  }, []);

  const refreshOnline = useCallback(async () => {
    const fresh = await fetchGamePack(token);
    assertSession();
    await saveGamePack(fresh);
    const rows = await listTeamSubmissions(token);
    assertSession();
    await AsyncStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(rows.data));
    const ranking = await fetchLeaderboard(token);
    setLeaderboard(ranking.data);
    if (fresh.data.team.play_status === 'finished') {
      const result = await postFinish(token);
      assertSession();
      await AsyncStorage.setItem(FINISH_KEY, JSON.stringify(result.data));
      setFinishResult(result.data);
    } else {
      await AsyncStorage.removeItem(FINISH_KEY);
      setFinishResult(null);
    }
  }, [token, assertSession]);

  const syncBox = useCallback(
    async (quiet = false): Promise<boolean> => {
      if (syncLock.current || actionLock.current) return false;
      syncLock.current = true;
      setSyncing(true);
      try {
        const result = await flushOutbox(token);
        if (result.refreshedPack) await refreshOnline();
        await reload();
        if (result.errors.length) {
          if (!quiet) setMessage(result.errors.join(' '));
          return false;
        }
        if (!quiet)
          setMessage('Wszystkie zapisane działania zostały zsynchronizowane.');
        return !hasPendingOutbox(await loadOutbox());
      } catch (error) {
        if (
          !quiet ||
          (error instanceof ApiError && [401, 403].includes(error.status))
        )
          reportError(error);
        return false;
      } finally {
        syncLock.current = false;
        setSyncing(false);
      }
    },
    [token, refreshOnline, reload, reportError],
  );

  useEffect(() => {
    void Promise.resolve().then(reload).catch(reportError);
  }, [reload, reportError]);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const update = () => setIsOnline(navigator.onLine);
      void Promise.resolve().then(update);
      window.addEventListener('online', update);
      window.addEventListener('offline', update);
      return () => {
        window.removeEventListener('online', update);
        window.removeEventListener('offline', update);
      };
    }
    return NetInfo.addEventListener((state) => {
      // Serwer gry może działać w lokalnej sieci bez dostępu do sondy NetInfo.
      setIsOnline(state.isConnected === true);
    });
  }, []);
  useEffect(() => {
    if (!isOnline) return;
    void Promise.resolve().then(() => syncBox(true));
    // REST jest źródłem prawdy również po utracie zdarzenia WebSocket.
    const timer = setInterval(() => {
      void syncBox(true);
    }, 20_000);
    return () => clearInterval(timer);
  }, [isOnline, syncBox]);
  useEffect(
    () =>
      connectTeamSocket(
        token,
        (envelope) => {
          if (
            envelope.event === 'submission.reviewed' ||
            envelope.event === 'leaderboard.updated'
          )
            void syncBox(true);
        },
        onExcluded,
        () => teamIdRef.current,
      ),
    [token, onExcluded, syncBox],
  );

  const currentStep = useMemo(
    () => (pack ? findCurrentStep(pack, localSteps) : null),
    [pack, localSteps],
  );
  const local = currentStep ? localSteps[currentStep.checkpoint_id] : undefined;
  const scoring = pack?.data.scoring ?? {};
  const isResident = pack?.data.team.origin === 'resident';

  async function runAction(operation: () => Promise<void>) {
    if (actionLock.current || syncLock.current) return;
    actionLock.current = true;
    setBusy(true);
    setMessage(null);
    try {
      await operation();
      await reload();
    } catch (error) {
      reportError(error);
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
    if (isOnline) void syncBox(true);
  }

  async function queue(
    entry: Omit<OutboxEntry, 'status' | 'capturedAt' | 'clientSubmissionId'>,
    clientId = Crypto.randomUUID(),
  ) {
    assertSession();
    // Najpierw trwały dziennik; z niego odtwarzamy widok i punkty po ubiciu procesu.
    await appendOutbox({
      ...entry,
      clientSubmissionId: clientId,
      capturedAt: new Date().toISOString(),
      status: 'pending',
    });
    return clientId;
  }

  async function sendQueuedAndShowFeedback(
    clientId: string,
    kind: OutboxEntry['kind'],
    hasMoreSteps: boolean,
  ) {
    if (!isOnline) {
      setMessage('Odpowiedź zapisana. Wyślesz ją po połączeniu z internetem.');
      return;
    }
    const result = await flushOutbox(token);
    if (result.refreshedPack) await refreshOnline();
    const match = result.processed.find(
      (item) => item.clientSubmissionId === clientId,
    );
    if (match)
      setResultDialog(
        feedbackFromFlush(kind, match, match.story_unlocked, hasMoreSteps),
      );
    else if (result.errors.length) setMessage(result.errors.join(' '));
  }

  async function handleDiscover(step: GamePackStep) {
    await runAction(async () => {
      // Nazwa oraz wariant either z podaną nazwą działają również bez GPS.
      const needsGps =
        step.confirm_by === 'gps' ||
        (step.confirm_by === 'either' && !placeName.trim());
      const coords = needsGps ? await deviceCoords() : null;
      const inputError = validateDiscoveryInput(
        step,
        placeName,
        needsGps,
        Boolean(coords),
      );
      if (inputError) throw new Error(inputError);
      const lat = coords?.lat ?? 0,
        lng = coords?.lng ?? 0;
      const clientId = await queue({
        kind: 'discovery',
        checkpointId: step.checkpoint_id,
        clientLat: lat,
        clientLng: lng,
        placeName: placeName.trim() || undefined,
      });
      const hasMoreSteps = Boolean(
        pack && pack.data.steps.length > step.position + 1,
      );
      await sendQueuedAndShowFeedback(clientId, 'discovery', hasMoreSteps);
    });
  }

  async function handleClue(step: GamePackStep, index: 1 | 2 | 3) {
    if (!local || local.cluesUsed + 1 !== index) return;
    await runAction(async () => {
      await queue({
        kind: 'clue',
        checkpointId: step.checkpoint_id,
        clientLat: 0,
        clientLng: 0,
        clueIndex: index,
      });
    });
  }

  async function handlePhoto(
    step: GamePackStep,
    task: GamePackStep['tasks'][number],
    gallery: boolean,
  ) {
    await runAction(async () => {
      if (gallery && task.task_config.allow_gallery === false)
        throw new Error('Galeria jest wyłączona dla tego zadania.');
      const permission = gallery
        ? await ImagePicker.requestMediaLibraryPermissionsAsync()
        : await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted)
        throw new Error(
          'Aby dodać zdjęcie, zezwól na dostęp do aparatu lub galerii.',
        );
      const options = {
        mediaTypes: ['images'] as ImagePicker.MediaType[],
        quality: 0.75,
      };
      const result = gallery
        ? await ImagePicker.launchImageLibraryAsync(options)
        : await ImagePicker.launchCameraAsync(options);
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > 8 * 1024 * 1024)
        throw new Error(
          'Zdjęcie jest za duże. Wybierz plik mniejszy niż 8 MB.',
        );
      const clientId = Crypto.randomUUID();
      const photoUri = await persistPhoto(clientId, asset.uri);
      await queue(
        {
          kind: 'task',
          checkpointId: step.checkpoint_id,
          taskId: task.id,
          clientLat: 0,
          clientLng: 0,
          photoUri,
          photoMimeType: asset.mimeType ?? 'image/jpeg',
        },
        clientId,
      );
      setMessage(
        'Zdjęcie zapisane na urządzeniu. Punkty zostaną doliczone po ocenie organizatora.',
      );
    });
  }

  async function handleTask(
    step: GamePackStep,
    task: GamePackStep['tasks'][number],
  ) {
    await runAction(async () => {
      const coords =
        task.task_type === 'gps_only' ? await deviceCoords() : null;
      if (task.task_type === 'gps_only' && !coords)
        throw new Error('Brak lokalizacji. Włącz GPS i spróbuj ponownie.');
      const options =
        task.task_type === 'multi_choice'
          ? selectedMulti
          : selectedOption
            ? [selectedOption]
            : [];
      const matches = Object.entries(matchRights).map(([id, right]) => ({
        id,
        right,
      }));
      const lat = coords?.lat ?? 0,
        lng = coords?.lng ?? 0;
      const inputError = validateTaskInput(
        task,
        taskAnswer,
        options,
        matches,
      );
      if (inputError) throw new Error(inputError);
      const clientId = await queue({
        kind: 'task',
        checkpointId: step.checkpoint_id,
        taskId: task.id,
        clientLat: lat,
        clientLng: lng,
        answerText: task.task_type === 'text_input' ? taskAnswer : undefined,
        selectedOptionIds: ['single_choice', 'multi_choice'].includes(
          task.task_type,
        )
          ? options
          : undefined,
        matches: task.task_type === 'matching' ? matches : undefined,
      });
      const hasMoreSteps = Boolean(
        pack && pack.data.steps.length > step.position + 1,
      );
      await sendQueuedAndShowFeedback(clientId, 'task', hasMoreSteps);
      setTaskAnswer('');
      setSelectedOption(null);
      setSelectedMulti([]);
      setMatchRights({});
    });
  }

  function requestSkip(step: GamePackStep) {
    skipStepRef.current = step;
    setSkipDialogOpen(true);
  }

  function confirmSkipNow() {
    const step = skipStepRef.current;
    if (!step) return;
    skipStepRef.current = null;
    setSkipDialogOpen(false);
    void runAction(async () => {
      await queue({
        kind: 'skip',
        checkpointId: step.checkpoint_id,
        clientLat: 0,
        clientLng: 0,
      });
    });
  }

  async function nextStep() {
    if (!currentStep || !local) return;
    await runAction(async () => {
      const states = await loadStepLocalState();
      states[currentStep.checkpoint_id] = { ...local, storyRead: true };
      await saveStepLocalState(states);
      setPlaceName('');
      setTaskAnswer('');
      setSelectedOption(null);
      setSelectedMulti([]);
      setMatchRights({});
    });
  }

  async function handleFinish() {
    if (actionLock.current || syncLock.current || !isOnline) return;
    setBusy(true);
    setMessage(null);
    try {
      if (!(await syncBox())) return;
      if (hasPendingOutbox(await loadOutbox()))
        throw new Error(
          'Skrzynka ma niewysłane działania. Spróbuj zsynchronizować ją ponownie.',
        );
      const res = await postFinish(token);
      assertSession();
      await AsyncStorage.setItem(FINISH_KEY, JSON.stringify(res.data));
      setFinishResult(res.data);
    } catch (error) {
      reportError(error);
    } finally {
      setBusy(false);
    }
  }

  if (finishResult)
    return (
      <FinishOfficialView
        score={finishResult.score}
        place={finishResult.place}
        onLeave={onLeave}
        pendingPhotoCount={Object.values(localSteps).reduce(
          (count, step) => count + step.pendingPhotoTaskIds.length,
          0,
        )}
      />
    );
  if (!pack)
    return (
      <PlayLoading
        title="Szukamy trasy"
        detail={message ?? 'Chwila, pakujemy mapę.'}
        onRetry={
          message
            ? () => {
                void refreshOnline().then(reload).catch(reportError);
              }
            : undefined
        }
      />
    );
  const leaveDialog = (
    <ConfirmDialog
      visible={leaveOpen}
      title="Wyjść z gry?"
      description="Postęp zostaje na tym telefonie i na serwerze. Wrócisz do dołączenia — wejście ponownie tym kodem zależy od lobby."
      confirmLabel="Wyjdź"
      busy={busy || syncing}
      onCancel={() => setLeaveOpen(false)}
      onConfirm={() => {
        setLeaveOpen(false);
        onLeave();
      }}
    />
  );

  if (!currentStep)
    return (
      <>
        <FinishLocalView
          localScore={localScore}
          pendingOutbox={pendingOutbox}
          isOnline={isOnline}
          busy={busy || syncing}
          message={message}
          onSync={() => {
            void syncBox();
          }}
          onFinish={() => {
            void handleFinish();
          }}
          onRequestLeave={() => setLeaveOpen(true)}
        />
        {leaveDialog}
      </>
    );
  if (!local) return null;
  if (!introReady) return <PlayLoading title="Już startujemy" />;
  if (showIntro)
    return (
      <PlayOnboarding
        onDone={() => {
          setShowIntro(false);
          void markPlayIntroSeen();
        }}
      />
    );

  const activeTask = currentStep.tasks.find(
    (task) =>
      !local.completedTaskIds.includes(task.id) &&
      !local.pendingPhotoTaskIds.includes(task.id),
  );
  const nav = navigationTarget(currentStep, local, Boolean(isResident));
  const visitorReveal = !isResident
    ? currentStep.reveal_as === 'name'
      ? currentStep.place_name
      : `${currentStep.lat.toFixed(5)}, ${currentStep.lng.toFixed(5)} (promień ${currentStep.radius_m} m)`
    : null;
  const officialIndex = leaderboard.findIndex(
    (entry) => entry.team_id === pack.data.team.id,
  );
  const official = leaderboard[officialIndex];
  const taskStates = currentStep.task_states ?? [];
  const review = taskStates.find(
    (task) =>
      task.task_id === activeTask?.id &&
      task.verification_status === 'rejected',
  );
  let stickyCta: StickyCta | null = null;
  if (local.storyUnlocked)
    stickyCta = {
      icon:
        currentStep.position === pack.data.steps.length - 1
          ? 'flag-checkered'
          : 'arrow-right-circle',
      label:
        currentStep.position === pack.data.steps.length - 1
          ? 'Przejdź do podsumowania'
          : 'Następny punkt',
      onPress: () => {
        void nextStep();
      },
    };
  else if (!local.discoveryConfirmed)
    stickyCta = {
      icon:
        currentStep.confirm_by === 'gps' ? 'crosshairs-gps' : 'map-marker-check',
      label:
        currentStep.confirm_by === 'gps' ? 'Lokalizuj' : 'Potwierdź miejsce',
      onPress: () => {
        void handleDiscover(currentStep);
      },
    };
  else if (activeTask)
    stickyCta = {
      icon:
        activeTask.task_type === 'photo_upload'
          ? 'camera'
          : activeTask.task_type === 'gps_only'
            ? 'crosshairs-gps'
            : 'check-circle',
      label:
        activeTask.task_type === 'photo_upload'
          ? 'Zrób zdjęcie'
          : activeTask.task_type === 'gps_only'
            ? 'Lokalizuj'
            : 'Potwierdź odpowiedź',
      onPress: () => {
        void (activeTask.task_type === 'photo_upload'
          ? handlePhoto(currentStep, activeTask, false)
          : handleTask(currentStep, activeTask));
      },
    };

  const canSkipTasks =
    local.discoveryConfirmed &&
    Boolean(activeTask) &&
    !local.storyUnlocked &&
    !local.tasksSkipped;
  const skipCost = Number(scoring.task_skip_cost ?? 0);

  return (
  <>
    <PlayShell
      stickyCta={stickyCta}
      message={message}
      busy={busy || syncing}
      onRequestLeave={() => setLeaveOpen(true)}
      leaveDisabled={busy || syncing}
      utilityStart={
        canSkipTasks
          ? {
              icon: 'skip-forward',
              label: 'Pomiń',
              variant: 'ghost',
              disabled: busy || syncing,
              onPress: () => requestSkip(currentStep),
            }
          : null
      }
      utilityEnd={{
        icon: syncing
          ? undefined
          : pendingOutbox
            ? 'cloud-upload'
            : 'refresh',
        label: syncing ? 'Wysyłanie…' : pendingOutbox ? 'Wyślij' : 'Odśwież',
        variant: 'secondary',
        loading: syncing,
        disabled: !isOnline || busy,
        onPress: () => {
          void syncBox();
        },
      }}
    >
      <ScoreBar
        localScore={localScore}
        stepIndex={currentStep.position}
        stepCount={pack.data.steps.length}
        officialScore={official?.score}
        officialPlace={officialIndex >= 0 ? officialIndex + 1 : null}
        isOnline={isOnline}
        pendingOutbox={pendingOutbox}
      />
      {review ? (
        <Text style={styles.muted} accessibilityLiveRegion="polite">
          Zdjęcie wymaga poprawy:{' '}
          {review.review_note || 'Dodaj nowe zdjęcie zgodne z poleceniem.'}
        </Text>
      ) : null}
      {!local.discoveryConfirmed ? (
        <DiscoveryView
          step={currentStep}
          local={local}
          nextClueCost={
            local.cluesUsed < 2
              ? Number(scoring[`clue_${local.cluesUsed + 1}_cost`] ?? 0)
              : 0
          }
          isResident={Boolean(isResident)}
          visitorReveal={visitorReveal}
          placeName={placeName}
          onPlaceNameChange={setPlaceName}
          canNavigate={Boolean(nav)}
          navigateDisabled={busy || syncing}
          onNavigate={() => {
            if (nav)
              void openMapsNavigation(nav.lat, nav.lng, nav.label).catch(
                reportError,
              );
          }}
          onRequestClue={(index, cost) => {
            setClueDialog({ index, cost });
          }}
          busy={busy || syncing}
        />
      ) : null}
      {local.discoveryConfirmed && activeTask && !local.storyUnlocked ? (
        <TaskView
          task={activeTask}
          taskAnswer={taskAnswer}
          onTaskAnswer={setTaskAnswer}
          selectedOption={selectedOption}
          selectedMulti={selectedMulti}
          onToggleOption={(id, multiple) => {
            if (multiple)
              setSelectedMulti((current) =>
                current.includes(id)
                  ? current.filter((value) => value !== id)
                  : [...current, id],
              );
            else setSelectedOption(id);
          }}
          matchRights={matchRights}
          onMatch={(id, right) =>
            setMatchRights((previous) => ({ ...previous, [id]: right }))
          }
          busy={busy || syncing}
          onGallery={() => {
            void handlePhoto(currentStep, activeTask, true);
          }}
        />
      ) : null}
      {local.storyUnlocked ? (
        <StoryView storyText={currentStep.story_text} />
      ) : null}
      {!isOnline ? (
        <Text style={styles.muted}>Gracie bez sieci. Wyślemy później.</Text>
      ) : null}
    </PlayShell>
    <ConfirmDialog
      visible={clueDialog !== null}
      title="Wziąć podpowiedź?"
      description={
        clueDialog && clueDialog.cost > 0
          ? `Odejmie ${clueDialog.cost} pkt od wyniku drużyny.`
          : 'Ta podpowiedź jest darmowa.'
      }
      confirmLabel="Pokaż"
      busy={busy || syncing}
      onCancel={() => setClueDialog(null)}
      onConfirm={() => {
        if (!clueDialog) return;
        const index = clueDialog.index;
        setClueDialog(null);
        void handleClue(currentStep, index);
      }}
    />
    <ConfirmDialog
      visible={skipDialogOpen}
      title="Pominąć resztę zadań?"
      description={`Nierozwiązane zadania tego punktu znikną. Kara: ${skipCost} pkt.`}
      confirmLabel="Pomiń zadania"
      busy={busy || syncing}
      onCancel={() => {
        skipStepRef.current = null;
        setSkipDialogOpen(false);
      }}
      onConfirm={confirmSkipNow}
    />
    <PlayResultDialog
      visible={resultDialog !== null}
      title={resultDialog?.title ?? ''}
      description={resultDialog?.description ?? ''}
      onClose={() => setResultDialog(null)}
    />
    {leaveDialog}
  </>
  );
}

const styles = StyleSheet.create({
  muted: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
});
