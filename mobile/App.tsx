import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from './src/api/client';
import { getSession } from './src/api/teams';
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
} from './src/storage/auth';
import { colors } from './src/theme/tokens';

type AppPhase = 'boot' | 'join' | 'lobby' | 'play' | 'excluded';

export default function App() {
  const fontsLoaded = useAppFonts();
  const [phase, setPhase] = useState<AppPhase>('boot');
  const [token, setToken] = useState<string | null>(null);
  const [exclusionReason, setExclusionReason] =
    useState<ExclusionReason>('kick');

  const abandonSession = useCallback(async () => {
    await clearTeamLocalData();
    setToken(null);
    setPhase('join');
  }, []);

  const boot = useCallback(async () => {
    try {
      const stored = await loadAccessToken();
      if (!stored) {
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
          await clearTeamLocalData();
          setPhase('join');
          return;
        }
      }

      setToken(stored);
      const rawPack = await loadGamePack();
      const pack = parseGamePack(rawPack);
      const playing =
        session !== null && session.team.play_status === 'playing';

      if (playing && pack) {
        setPhase('play');
        return;
      }

      if (!playing && pack) {
        await clearGamePack();
      }
      setPhase('lobby');
    } catch {
      await clearTeamLocalData();
      setToken(null);
      setPhase('join');
    }
  }, []);

  useEffect(() => {
    if (!fontsLoaded) {
      return;
    }
    void boot();
  }, [boot, fontsLoaded]);

  const handleExcluded = useCallback((reason: ExclusionReason) => {
    void clearTeamLocalData();
    setToken(null);
    setExclusionReason(reason);
    setPhase('excluded');
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {!fontsLoaded || phase === 'boot' ? (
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
      {fontsLoaded && phase === 'join' ? (
        <JoinScreen
          onJoined={(accessToken) => {
            setToken(accessToken);
            setPhase('lobby');
          }}
        />
      ) : null}
      {fontsLoaded && phase === 'lobby' && token ? (
        <LobbyScreen
          token={token}
          onPlayReady={() => setPhase('play')}
          onExcluded={handleExcluded}
          onAbandonSession={() => void abandonSession()}
        />
      ) : null}
      {fontsLoaded && phase === 'play' && token ? (
        <PlayScreen token={token} onExcluded={handleExcluded} />
      ) : null}
      {fontsLoaded && phase === 'excluded' ? (
        <ExcludedScreen
          reason={exclusionReason}
          onLeave={() => void abandonSession()}
        />
      ) : null}
    </SafeAreaProvider>
  );
}