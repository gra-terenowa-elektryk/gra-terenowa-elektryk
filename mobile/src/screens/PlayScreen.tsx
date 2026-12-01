import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import NetInfo from '@react-native-community/netinfo';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { ApiError } from '../api/client';
import {
  fetchGamePack,
  fetchLeaderboard,
  listTeamSubmissions,
  postFinish,
  type LeaderboardEntry,
} from '../api/teams';
import { navigationTarget } from '../game/navigationTarget';
import { openMapsNavigation } from '../utils/openMaps';
import type { ExclusionReason } from './ExcludedScreen';
import { connectTeamSocket } from '../realtime/teamSocket';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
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
import {
  findCurrentStep,
  parseGamePack,
  type GamePack,
  type GamePackStep,
  type StepLocalState,
} from '../game/types';
import { flushOutbox } from '../outbox/flush';
import { appendOutbox, hasPendingOutbox, loadOutbox } from '../outbox/store';
import { loadGamePack, saveGamePack } from '../storage/auth';
import { persistPhoto } from '../storage/photos';
import { colors, fonts, space, tabularNums, typography } from '../theme/tokens';

type PlayScreenProps = {
  token: string;
  onExcluded: (reason: ExclusionReason) => void;
};

async function deviceCoords(): Promise<{ lat: number; lng: number }> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    return { lat: 0, lng: 0 };
  }
  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

function nowIso(): string {
  return new Date().toISOString();
}

type StickyCta = {
  label: string;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  onPress: () => void;
};

export function PlayScreen({ token, onExcluded }: PlayScreenProps) {
  const insets = useSafeAreaInsets();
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
    const raw = await loadGamePack();
    const parsed = parseGamePack(raw);
    if (!parsed) {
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
  }, [loadLeaderboard]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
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
          let pending = stepState.pendingPhotoTaskIds.filter(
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
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        onExcluded('kick');
        return;
      }
      setMessage(err instanceof ApiError ? err.message : 'Synchronizacja nie powiodła się.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDiscover(step: GamePackStep) {
    setBusy(true);
    setMessage(null);
    try {
      const { lat, lng } = await deviceCoords();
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
    const { lat, lng } = await deviceCoords();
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
    const { lat, lng } = await deviceCoords();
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
    try {
      await syncBox();
      const res = await postFinish(token);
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
      <SafeAreaView style={styles.safe}>
        <View style={styles.finishHero}>
          <Text style={styles.finishTitle}>Koniec gry</Text>
          <Text style={styles.finishLabel}>Oficjalny wynik</Text>
          <Text style={[styles.finishScoreOfficial, tabularNums]}>
            {finishResult.score} pkt
          </Text>
          <Text style={[styles.finishPlace, tabularNums]}>
            Miejsce {finishResult.place}
          </Text>
        </View>
      </SafeAreaView>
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
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <View style={styles.endScroll}>
          <Text style={styles.finishTitle}>Wszystkie punkty zamknięte</Text>
          <Text style={styles.finishLabel}>Wynik lokalny</Text>
          <Text style={[styles.finishScoreLocal, tabularNums]}>
            {localScore} pkt
          </Text>
          <Text style={styles.muted}>
            Finish nie zwrócił jeszcze 200 — wyślij grę, gdy skrzynka jest pusta.
          </Text>
          {pendingOutbox ? (
            <Text style={styles.localHint}>Skrzynka ma niewysłane wpisy.</Text>
          ) : null}
          <PrimaryButton
            label="Synchronizuj"
            variant="secondary"
            loading={busy}
            onPress={() => void syncBox()}
          />
        </View>
        <View
          style={[
            styles.ctaBar,
            { paddingBottom: Math.max(insets.bottom, space[200]) },
          ]}
        >
          {!isOnline ? (
            <Text style={styles.muted}>
              Do zakończenia gry potrzebny jest internet.
            </Text>
          ) : null}
          {message ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {message}
            </Text>
          ) : null}
          <PrimaryButton
            label="Zakończ i wyślij"
            loading={busy}
            disabled={!isOnline}
            onPress={() => void handleFinish()}
          />
        </View>
      </SafeAreaView>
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
      label:
        currentStep.confirm_by === 'gps' ? 'Lokalizuj' : 'Potwierdź',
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
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.scrollFlex}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.scoreBar}>
          <Text style={styles.scoreLabel}>Wynik lokalny</Text>
          <Text style={[styles.scoreValue, tabularNums]}>{localScore}</Text>
          {officialRow ? (
            <Text style={[styles.muted, tabularNums]}>
              Oficjalnie: {officialRow.score} pkt
              {officialPlace ? ` · miejsce ${officialPlace}` : ''}
            </Text>
          ) : null}
          <Text style={styles.localNote}>
            Wynik na telefonie jest lokalny do „Zakończ i wyślij”.
          </Text>
          {!isOnline ? (
            <Text style={styles.muted}>Brak sieci</Text>
          ) : null}
          {pendingOutbox ? (
            <Text style={styles.localHint}>Oczekują wpisy w skrzynce</Text>
          ) : null}
        </View>

        <Text style={styles.stepMeta}>Krok {currentStep.position + 1}</Text>

        {isResident ? (
          <Text style={styles.clue}>{currentStep.clue_text}</Text>
        ) : (
          <Text style={styles.body}>Cel: {visitorReveal}</Text>
        )}

        {local.revealLetterMask ? (
          <Text style={styles.reveal}>Maska: {local.revealLetterMask}</Text>
        ) : null}
        {local.revealPlaceName ? (
          <Text style={styles.reveal}>Nazwa: {local.revealPlaceName}</Text>
        ) : null}
        {local.revealLat != null ? (
          <Text style={styles.reveal}>
            GPS: {local.revealLat.toFixed(5)}, {local.revealLng?.toFixed(5)}
          </Text>
        ) : null}
        {local.revealExtraClue ? (
          <Text style={styles.reveal}>{local.revealExtraClue}</Text>
        ) : null}

        {nav && !discovered ? (
          <PrimaryButton
            label="Nawiguj"
            variant="secondary"
            disabled={!isOnline || busy}
            onPress={() =>
              void openMapsNavigation(nav.lat, nav.lng, nav.label)
            }
          />
        ) : null}

        {isResident && !discovered && local.cluesUsed < 3 ? (
          <View style={styles.row}>
            <PrimaryButton
              label={`Podpowiedź ${local.cluesUsed + 1}`}
              variant="secondary"
              disabled={busy}
              onPress={() =>
                void handleClue(
                  currentStep,
                  (local.cluesUsed + 1) as 1 | 2 | 3,
                )
              }
            />
          </View>
        ) : null}

        {!discovered ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Potwierdź miejsce</Text>
            {currentStep.confirm_by !== 'gps' ? (
              <TextField
                label="Nazwa miejsca"
                value={placeName}
                onChangeText={setPlaceName}
              />
            ) : null}
          </View>
        ) : null}

        {discovered && activeTask && !storyVisible ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{activeTask.prompt}</Text>
            {activeTask.task_type === 'text_input' ? (
              <TextField
                label="Odpowiedź"
                value={taskAnswer}
                onChangeText={setTaskAnswer}
              />
            ) : null}
            {activeTask.task_type === 'single_choice' ? (
              <View style={styles.options}>
                {(
                  (activeTask.task_config.options as { id: string; label: string }[]) ??
                  []
                ).map((opt) => (
                  <PrimaryButton
                    key={opt.id}
                    label={opt.label}
                    variant={
                      selectedOption === opt.id ? 'primary' : 'secondary'
                    }
                    onPress={() => setSelectedOption(opt.id)}
                  />
                ))}
              </View>
            ) : null}
            {activeTask.task_type === 'multi_choice' ? (
              <View style={styles.options}>
                {(
                  (activeTask.task_config.options as { id: string; label: string }[]) ??
                  []
                ).map((opt) => (
                  <PrimaryButton
                    key={opt.id}
                    label={opt.label}
                    variant={
                      selectedMulti.includes(opt.id) ? 'primary' : 'secondary'
                    }
                    onPress={() =>
                      setSelectedMulti((current) =>
                        current.includes(opt.id)
                          ? current.filter((id) => id !== opt.id)
                          : [...current, opt.id],
                      )
                    }
                  />
                ))}
              </View>
            ) : null}
            {activeTask.task_type === 'matching' ? (
              <View style={styles.options}>
                {(
                  (activeTask.task_config.pairs as {
                    id: string;
                    left: string;
                    right: string;
                  }[]) ?? []
                ).map((pair) => {
                  const rights = [
                    ...new Set(
                      (
                        (activeTask.task_config.pairs as { right: string }[]) ??
                        []
                      ).map((p) => p.right),
                    ),
                  ];
                  return (
                    <View key={pair.id} style={styles.matchRow}>
                      <Text style={styles.matchLeft}>{pair.left}</Text>
                      <View style={styles.matchOptions}>
                        {rights.map((right) => (
                          <PrimaryButton
                            key={`${pair.id}-${right}`}
                            label={right}
                            variant={
                              matchRights[pair.id] === right
                                ? 'primary'
                                : 'secondary'
                            }
                            onPress={() =>
                              setMatchRights((prev) => ({
                                ...prev,
                                [pair.id]: right,
                              }))
                            }
                          />
                        ))}
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}
            {activeTask.task_type === 'gps_only' ? (
              <Text style={styles.muted}>
                Zadanie GPS — wyślij po dotarciu w promień punktu.
              </Text>
            ) : null}
            {activeTask.task_type === 'photo_upload' ? (
              <>
                {typeof activeTask.task_config.hint === 'string' &&
                String(activeTask.task_config.hint).trim() ? (
                  <Text style={styles.muted}>
                    {String(activeTask.task_config.hint)}
                  </Text>
                ) : null}
                {activeTask.task_config.allow_gallery !== false ? (
                  <PrimaryButton
                    label="Wybierz z galerii"
                    variant="secondary"
                    loading={busy}
                    onPress={() =>
                      void handlePhotoTask(currentStep, activeTask, true)
                    }
                  />
                ) : null}
              </>
            ) : null}
          </View>
        ) : null}

        {isResident &&
        discovered &&
        local.cluesUsed >= 3 &&
        openTasks.length > 0 &&
        !local.tasksSkipped ? (
          <PrimaryButton
            label="Pomiń zadania"
            variant="ghost"
            onPress={() => confirmSkipTasks(currentStep)}
          />
        ) : null}

        {storyVisible ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notatka</Text>
            <Text style={styles.body}>{currentStep.story_text}</Text>
          </View>
        ) : null}

        <PrimaryButton
          label="Synchronizuj skrzynkę"
          variant="secondary"
          loading={busy}
          onPress={() => void syncBox()}
        />
        {message && !stickyCta ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {message}
          </Text>
        ) : null}
      </ScrollView>
      {stickyCta ? (
        <View
          style={[
            styles.ctaBar,
            { paddingBottom: Math.max(insets.bottom, space[200]) },
          ]}
        >
          {message ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {message}
            </Text>
          ) : null}
          <PrimaryButton
            label={stickyCta.label}
            variant={stickyCta.variant ?? 'primary'}
            loading={busy}
            disabled={stickyCta.disabled}
            onPress={stickyCta.onPress}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.oat },
  scrollFlex: { flex: 1 },
  scroll: {
    padding: space[300],
    gap: space[200],
    paddingBottom: space[400],
  },
  endScroll: {
    flex: 1,
    paddingHorizontal: space[300],
    paddingVertical: space[800],
    gap: space[200],
    justifyContent: 'center',
    alignItems: 'center',
  },
  ctaBar: {
    backgroundColor: colors.oatRaised,
    borderTopWidth: 1,
    borderTopColor: colors.oatLine,
    paddingHorizontal: space[300],
    paddingTop: space[200],
    gap: space[150],
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.oat,
  },
  centerBlock: {
    flex: 1,
    padding: space[300],
    gap: space[200],
    justifyContent: 'center',
  },
  finishHero: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: space[300],
    paddingVertical: space[800],
    gap: space[200],
  },
  finishTitle: {
    fontSize: typography.hero,
    fontFamily: fonts.sansBold,
    color: colors.forest,
    textAlign: 'center',
  },
  finishLabel: {
    fontSize: typography.label,
    fontFamily: fonts.sans,
    color: colors.forestMuted,
    textAlign: 'center',
  },
  finishScoreOfficial: {
    fontSize: typography.hero,
    fontFamily: fonts.monoSemi,
    color: colors.forest,
    textAlign: 'center',
  },
  finishScoreLocal: {
    fontSize: typography.hero,
    fontFamily: fonts.monoSemi,
    color: colors.tomato,
    textAlign: 'center',
  },
  finishPlace: {
    fontSize: typography.title,
    fontFamily: fonts.monoSemi,
    color: colors.forest,
    textAlign: 'center',
  },
  scoreBar: {
    backgroundColor: colors.oatRaised,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.oatLine,
    padding: space[200],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: space[100],
  },
  scoreLabel: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
  scoreValue: {
    color: colors.forest,
    fontSize: typography.title,
    fontFamily: fonts.monoSemi,
  },
  localHint: {
    color: colors.tomato,
    fontSize: typography.label,
    fontFamily: fonts.sans,
    width: '100%',
  },
  localNote: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
    width: '100%',
  },
  stepMeta: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
  clue: {
    color: colors.forest,
    fontSize: typography.body,
    fontFamily: fonts.sans,
    lineHeight: 22,
  },
  body: {
    color: colors.forest,
    fontSize: typography.body,
    fontFamily: fonts.sans,
    lineHeight: 22,
  },
  reveal: {
    color: colors.forest,
    fontSize: typography.label,
    fontFamily: fonts.mono,
  },
  section: { gap: space[200] },
  sectionTitle: {
    fontSize: typography.body,
    fontFamily: fonts.sansSemi,
    color: colors.forest,
  },
  row: { flexDirection: 'row', gap: space[200] },
  options: { gap: space[100] },
  matchRow: { gap: space[100] },
  matchLeft: {
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
    color: colors.forest,
  },
  matchOptions: { gap: space[50] },
  title: {
    fontSize: typography.title,
    fontFamily: fonts.sansBold,
    color: colors.forest,
  },
  muted: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
  error: {
    color: colors.tomato,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
});