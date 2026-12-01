import { useCallback, useEffect, useState } from 'react';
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
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { saveGamePack } from '../storage/auth';
import { connectTeamSocket } from '../realtime/teamSocket';
import type { ExclusionReason } from './ExcludedScreen';
import { colors, fonts, space, typography } from '../theme/tokens';

type LobbyScreenProps = {
  token: string;
  onPlayReady: () => void;
  onExcluded: (reason: ExclusionReason) => void;
};

const POLL_MS = 5000;

export function LobbyScreen({ token, onPlayReady, onExcluded }: LobbyScreenProps) {
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<TeamSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [points, setPoints] = useState('');
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await getSession(token);
      setSession(data);
      setPoints(String(data.team.points_to_visit));
      setError(null);
      if (data.team.play_status === 'playing') {
        onPlayReady();
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        onExcluded('kick');
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Błąd sesji.');
    } finally {
      setLoading(false);
    }
  }, [token, onPlayReady, onExcluded]);

  useEffect(() => {
    void load();
    const id = setInterval(() => {
      void load();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    const disconnect = connectTeamSocket(
      token,
      (envelope) => {
        if (
          envelope.event === 'lobby.started' ||
          envelope.event === 'lobby.finished'
        ) {
          void load();
        }
      },
      onExcluded,
    );
    return disconnect;
  }, [token, load, onExcluded]);

  const canEdit =
    session &&
    (session.team.play_status === 'lobby' || session.team.play_status === 'ready');

  const canStart =
    session &&
    session.lobby.status === 'active' &&
    session.team.play_status === 'ready';

  async function saveRegistration() {
    if (!session) {
      return;
    }
    const pointsNum = Number.parseInt(points, 10);
    if (!Number.isFinite(pointsNum) || pointsNum < 1) {
      setError('Niepoprawna liczba punktów.');
      return;
    }
    setSaving(true);
    try {
      await patchRegistration(token, {
        origin: session.team.origin,
        points_to_visit: pointsNum,
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Zapis nie powiódł się.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStart() {
    setStarting(true);
    setError(null);
    try {
      let pack;
      try {
        pack = await startGame(token);
      } catch (err) {
        if (err instanceof ApiError && err.code === 'route_already_started') {
          pack = await fetchGamePack(token);
        } else {
          throw err;
        }
      }
      await saveGamePack(pack);
      onPlayReady();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Start nie powiódł się.');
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
        <Text style={styles.meta}>
          Status lobby: {session.lobby.status} · Drużyna: {session.team.play_status}
        </Text>
        {session.lobby.welcome_text ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Powitanie</Text>
            <Text style={styles.body}>{session.lobby.welcome_text}</Text>
          </View>
        ) : null}
        {session.lobby.rules_text ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Zasady</Text>
            <Text style={styles.body}>{session.lobby.rules_text}</Text>
          </View>
        ) : null}

        {session.team.play_status === 'lobby' ? (
          <Text style={styles.hint}>Oczekiwanie na start lobby przez organizatora.</Text>
        ) : null}

        {canEdit ? (
          <TextField
            label={`Punkty do odwiedzenia (max ${session.checkpoint_count})`}
            keyboardType="number-pad"
            value={points}
            onChangeText={setPoints}
          />
        ) : null}

        {canEdit ? (
          <PrimaryButton
            label="Zapisz ustawienia"
            variant="secondary"
            loading={saving}
            onPress={() => void saveRegistration()}
          />
        ) : null}

        {canStart ? (
          <Text style={styles.hint}>Lobby jest aktywne — możesz rozpocząć grę.</Text>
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
    padding: space[300],
    gap: space[300],
    paddingBottom: space[400],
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
    padding: space[300],
  },
  title: {
    fontSize: typography.title,
    fontFamily: fonts.sansBold,
    color: colors.forest,
  },
  meta: {
    fontSize: typography.label,
    fontFamily: fonts.sans,
    color: colors.forestMuted,
  },
  card: {
    backgroundColor: colors.oatRaised,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.oatLine,
    padding: space[200],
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
  hint: {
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