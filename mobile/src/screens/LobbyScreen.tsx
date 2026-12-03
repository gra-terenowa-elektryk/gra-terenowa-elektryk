import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
  getSession,
  patchRegistration,
  startGame,
  type TeamSession,
} from '../api/teams';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { saveGamePack } from '../storage/auth';
import { connectTeamSocket } from '../realtime/teamSocket';
import type { ExclusionReason } from './ExcludedScreen';
import {
  lobbyStatusLabel,
  originLabel,
  playStatusLabel,
} from '../theme/labels';
import { colors, fonts, space, tabularNums, typography } from '../theme/tokens';
import { createLogger } from '../logging/logger';

const log = createLogger('app');

type LobbyScreenProps = {
  token: string;
  onPlayReady: () => void;
  onExcluded: (reason: ExclusionReason) => void;
  onAbandonSession: () => void;
};

const POLL_MS = 5000;

export function LobbyScreen({
  token,
  onPlayReady,
  onExcluded,
  onAbandonSession,
}: LobbyScreenProps) {
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<TeamSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [origin, setOrigin] = useState<'resident' | 'visitor'>('resident');
  const [pointCount, setPointCount] = useState('1');
  const edited = useRef(false);
  const loadingRef = useRef(false);
  const teamIdRef = useRef<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const data = await getSession(token);
      log.debug('lobby_session_loaded', {
        playStatus: data.team.play_status,
        lobbyStatus: data.lobby.status,
      });
      setSession(data);
      teamIdRef.current = data.team.id;
      if (!edited.current) {
        setOrigin(data.team.origin);
        setPointCount(String(data.team.points_to_visit));
      }
      setError(null);
      if (
        data.team.play_status === 'playing' ||
        data.team.play_status === 'finished'
      ) {
        log.info('lobby_play_ready');
        onPlayReady();
      }
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        onExcluded('kick');
        return;
      }
      if (err instanceof ApiError && err.code === 'timeout') {
        setError(err.message);
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Błąd sesji.');
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [token, onPlayReady, onExcluded]);

  useEffect(() => {
    void Promise.resolve().then(load);
    const id = setInterval(() => {
      void load();
    }, POLL_MS);
    return () => {
      clearInterval(id);
    };
  }, [load]);

  useEffect(() => {
    const disconnect = connectTeamSocket(
      token,
      (envelope) => {
        if (
          envelope.event === 'lobby.started' ||
          envelope.event === 'lobby.finished'
        ) {
          log.info('lobby_ws_event', { event: envelope.event });
          void load();
        }
      },
      onExcluded,
      () => teamIdRef.current,
    );
    return disconnect;
  }, [token, load, onExcluded]);

  const canEdit =
    session &&
    (session.team.play_status === 'lobby' ||
      session.team.play_status === 'ready');

  const canStart =
    session &&
    session.lobby.status === 'active' &&
    session.team.play_status === 'ready';

  async function saveRegistration() {
    if (!session) {
      return;
    }
    const count = Number(pointCount);
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > session.checkpoint_count
    ) {
      setError(`Wybierz od 1 do ${session.checkpoint_count} punktów.`);
      return;
    }
    setSaving(true);
    try {
      await patchRegistration(token, {
        origin,
        points_to_visit: count,
      });
      log.info('lobby_registration_saved', { origin });
      edited.current = false;
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Zapis nie powiódł się.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStart() {
    setStarting(true);
    setError(null);
    log.info('lobby_start_game');
    try {
      let pack;
      try {
        pack = await startGame(token);
      } catch (err) {
        if (err instanceof ApiError && err.code === 'route_already_started') {
          log.info('lobby_start_route_already_started');
          pack = await fetchGamePack(token);
        } else {
          throw err;
        }
      }
      await saveGamePack(pack);
      log.info('lobby_start_ok');
      onPlayReady();
    } catch (err) {
      log.warn('lobby_start_failed', {
        message: err instanceof ApiError ? err.message : String(err),
      });
      setError(
        err instanceof ApiError ? err.message : 'Start nie powiódł się.',
      );
    } finally {
      setStarting(false);
    }
  }

  if (loading && !session) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.forest} size="large" />
      </View>
    );
  }

  if (!session) {
    return (
      <View style={styles.centered}>
        <Text style={styles.error}>{error ?? 'Brak sesji.'}</Text>
        <PrimaryButton
          label="Wróć do dołączenia"
          variant="secondary"
          onPress={onAbandonSession}
        />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.scrollFlex}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>{session.lobby.game_title}</Text>
        <View style={styles.chipRow}>
          <Chip label={lobbyStatusLabel(session.lobby.status)} />
          <Chip label={playStatusLabel(session.team.play_status)} />
          <Chip label={originLabel(origin)} />
        </View>

        {session.lobby.welcome_text ? (
          <Card>
            <Text style={styles.cardTitle}>Powitanie</Text>
            <Text style={styles.body}>{session.lobby.welcome_text}</Text>
          </Card>
        ) : null}
        {session.lobby.rules_text ? (
          <Card>
            <Text style={styles.cardTitle}>Zasady</Text>
            <Text style={styles.body}>{session.lobby.rules_text}</Text>
          </Card>
        ) : null}

        {session.team.play_status === 'lobby' ? (
          <Card>
            <Text style={styles.cardTitle}>Czekamy na organizatora</Text>
            <Text style={styles.body}>
              Organizator da sygnał do startu. W tym czasie wybierz pochodzenie
              drużyny i długość trasy. Zmiany zapisz przyciskiem poniżej.
            </Text>
          </Card>
        ) : null}

        {canEdit ? (
          <Card>
            <Text style={styles.cardTitle}>Ustawienia drużyny</Text>
            <Text style={styles.originLabel}>Skąd jesteście</Text>
            <View style={styles.originRow}>
              <PrimaryButton
                label="Mieszkaniec"
                variant={origin === 'resident' ? 'secondary' : 'ghost'}
                onPress={() => {
                  edited.current = true;
                  setOrigin('resident');
                }}
                style={styles.originBtn}
                accessibilityState={{ selected: origin === 'resident' }}
              />
              <PrimaryButton
                label="Gość"
                variant={origin === 'visitor' ? 'secondary' : 'ghost'}
                onPress={() => {
                  edited.current = true;
                  setOrigin('visitor');
                }}
                style={styles.originBtn}
                accessibilityState={{ selected: origin === 'visitor' }}
              />
            </View>
            <Text style={styles.pointsLine}>
              Punktów do odwiedzenia:{' '}
              <Text style={styles.pointsValue}>
                {session.team.points_to_visit}
              </Text>
            </Text>
            <TextField
              label={`Długość trasy (1–${session.checkpoint_count} punktów)`}
              keyboardType="number-pad"
              value={pointCount}
              onChangeText={(value) => {
                edited.current = true;
                setPointCount(value);
              }}
            />
            <PrimaryButton
              label="Zapisz ustawienia"
              variant="secondary"
              loading={saving}
              onPress={() => void saveRegistration()}
            />
          </Card>
        ) : null}

        {canStart ? (
          <Text style={styles.hint}>
            Lobby jest aktywne — możesz rozpocząć grę.
          </Text>
        ) : null}

        {error && !canStart ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </ScrollView>
      {canStart ? (
        <View
          style={[
            styles.ctaBar,
            { paddingBottom: Math.max(insets.bottom, space[200]) },
          ]}
        >
          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <PrimaryButton
            label="Rozpocznij grę"
            loading={starting}
            onPress={() => void handleStart()}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.oat,
  },
  scrollFlex: { flex: 1 },
  scroll: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    padding: space[300],
    gap: space[300],
    paddingBottom: space[400],
  },
  ctaBar: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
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
    padding: space[300],
    gap: space[200],
  },
  title: {
    fontSize: typography.title,
    fontFamily: fonts.sansBold,
    color: colors.forest,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[100],
  },
  cardTitle: {
    fontFamily: fonts.sansSemi,
    color: colors.forest,
    fontSize: typography.body,
  },
  body: {
    color: colors.forest,
    fontSize: typography.body,
    fontFamily: fonts.sans,
    lineHeight: 22,
  },
  originLabel: {
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
    color: colors.forest,
  },
  originRow: {
    flexDirection: 'row',
    gap: space[100],
  },
  originBtn: {
    flex: 1,
  },
  pointsLine: {
    fontSize: typography.label,
    fontFamily: fonts.sans,
    color: colors.forestMuted,
  },
  pointsValue: {
    fontFamily: fonts.mono,
    color: colors.forest,
    ...tabularNums,
  },
  hint: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
  error: {
    color: colors.forest,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
});
