import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from './src/api/client';
import { fetchGamePack, getSession } from './src/api/teams';
import { parseGamePack } from './src/game/types';
import { useAppFonts } from './src/theme/useAppFonts';
import { JoinScreen } from './src/screens/JoinScreen';
import {
  ExcludedScreen,
  type ExclusionReason,
} from './src/screens/ExcludedScreen';
import { LobbyScreen } from './src/screens/LobbyScreen';
import { PlayScreen } from './src/screens/PlayScreen';
import {
  clearGamePack,
  clearTeamLocalData,
  loadAccessToken,
  loadGamePack,
  saveGamePack,
} from './src/storage/auth';
import { colors } from './src/theme/tokens';
import { withTimeout } from './src/utils/withTimeout';
import { createLogger } from './src/logging/logger';

const log = createLogger('app');

type AppPhase = 'boot' | 'join' | 'lobby' | 'play' | 'excluded';

export default function App() {
  const { ready: fontsReady } = useAppFonts();
  const [uiReady, setUiReady] = useState(false);
  const [phase, setPhase] = useState<AppPhase>('boot');
  const [token, setToken] = useState<string | null>(null);
  const [exclusionReason, setExclusionReason] =
    useState<ExclusionReason>('kick');

  useEffect(() => {
    if (fontsReady) {
      setUiReady(true);
      return;
    }
    const fallback = setTimeout(() => setUiReady(true), 2500);
    return () => clearTimeout(fallback);
  }, [fontsReady]);

  const abandonSession = useCallback(async () => {
    log.info('abandon_session');
    await clearTeamLocalData();
    setToken(null);
    setPhase('join');
  }, []);

  const handleExcluded = useCallback((reason: ExclusionReason) => {
    log.info('excluded', { reason });
    void clearTeamLocalData();
    setToken(null);
    setExclusionReason(reason);
    setPhase('excluded');
  }, []);

  const enterPlay = useCallback(
    async (accessToken: string) => {
      const cached = await loadGamePack();
      log.info('enter_play_start', { hasCachedPack: Boolean(parseGamePack(cached)) });
      if (!parseGamePack(cached)) {
        try {
          const fresh = await fetchGamePack(accessToken);
          await saveGamePack(fresh);
        } catch (err) {
          if (
            err instanceof ApiError &&
            (err.status === 401 || err.status === 403)
          ) {
            handleExcluded('kick');
            return;
          }
          log.warn('enter_play_pack_fetch_failed', {
            message: err instanceof ApiError ? err.message : String(err),
          });
          setToken(accessToken);
          setPhase('lobby');
          return;
        }
      }
      setToken(accessToken);
      setPhase('play');
      log.info('enter_play', { phase: 'play' });
    },
    [handleExcluded],
  );

  const boot = useCallback(async () => {
    log.info('boot_start');
    try {
      const stored = await withTimeout(
        loadAccessToken(),
        5000,
        'Timeout SecureStore.',
      );
      if (!stored) {
        log.info('boot_phase', { phase: 'join', reason: 'no_token' });
        setPhase('join');
        return;
      }

      let session: Awaited<ReturnType<typeof getSession>> | null = null;
      try {
        session = await getSession(stored);
      } catch (err) {
        if (
          err instanceof ApiError &&
          (err.status === 401 || err.status === 403)
        ) {
          log.info('boot_phase', { phase: 'join', reason: 'session_unauthorized' });
          await clearTeamLocalData();
          setPhase('join');
          return;
        }
        log.warn('boot_session_failed', {
          message: err instanceof ApiError ? err.message : String(err),
        });
      }

      setToken(stored);
      const rawPack = await loadGamePack();
      const pack = parseGamePack(rawPack);
      const playing =
        session !== null && session.team.play_status === 'playing';

      if (pack && (playing || session === null)) {
        log.info('boot_phase', {
          phase: 'play',
          playing,
          hasSession: session !== null,
        });
        setPhase('play');
        return;
      }

      if (playing && !pack) {
        await enterPlay(stored);
        return;
      }

      if (session !== null && !playing && pack) {
        await clearGamePack();
      }
      log.info('boot_phase', {
        phase: 'lobby',
        playStatus: session?.team.play_status,
      });
      setPhase('lobby');
    } catch (err) {
      log.error('boot_failed', {
        message: err instanceof Error ? err.message : String(err),
      });
      await clearTeamLocalData();
      setToken(null);
      setPhase('join');
    }
  }, [enterPlay]);

  useEffect(() => {
    if (!uiReady) {
      return;
    }
    void boot();
  }, [boot, uiReady]);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {!uiReady || phase === 'boot' ? (
        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            backgroundColor: colors.oat,
          }}
        >
          <ActivityIndicator color={colors.forest} size="large" />
        </View>
      ) : null}
      {uiReady && phase === 'join' ? (
        <JoinScreen
          onJoined={(accessToken) => {
            log.info('phase_change', { phase: 'lobby', from: 'join' });
            setToken(accessToken);
            setPhase('lobby');
          }}
        />
      ) : null}
      {uiReady && phase === 'lobby' && token ? (
        <LobbyScreen
          token={token}
          onPlayReady={() => void enterPlay(token)}
          onExcluded={handleExcluded}
          onAbandonSession={() => void abandonSession()}
        />
      ) : null}
      {uiReady && phase === 'play' && token ? (
        <PlayScreen token={token} onExcluded={handleExcluded} />
      ) : null}
      {uiReady && phase === 'excluded' ? (
        <ExcludedScreen
          reason={exclusionReason}
          onLeave={() => void abandonSession()}
        />
      ) : null}
    </SafeAreaProvider>
  );
}