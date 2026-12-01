import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { JoinScreen } from './src/screens/JoinScreen';
import {
  ExcludedScreen,
  type ExclusionReason,
} from './src/screens/ExcludedScreen';
import { LobbyScreen } from './src/screens/LobbyScreen';
import { PlayScreen } from './src/screens/PlayScreen';
import { clearAccessToken, loadAccessToken, loadGamePack } from './src/storage/auth';
import { colors } from './src/theme/tokens';

type AppPhase = 'boot' | 'join' | 'lobby' | 'play' | 'excluded';

export default function App() {
  const [phase, setPhase] = useState<AppPhase>('boot');
  const [token, setToken] = useState<string | null>(null);
  const [exclusionReason, setExclusionReason] =
    useState<ExclusionReason>('kick');

  const boot = useCallback(async () => {
    const stored = await loadAccessToken();
    if (!stored) {
      setPhase('join');
      return;
    }
    setToken(stored);
    const pack = await loadGamePack();
    setPhase(pack ? 'play' : 'lobby');
  }, []);

  useEffect(() => {
    void boot();
  }, [boot]);

  const handleExcluded = useCallback((reason: ExclusionReason) => {
    void clearAccessToken();
    setToken(null);
    setExclusionReason(reason);
    setPhase('excluded');
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {phase === 'boot' ? (
        <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.oat }}>
          <ActivityIndicator color={colors.forest} size="large" />
        </View>
      ) : null}
      {phase === 'join' ? (
        <JoinScreen
          onJoined={(accessToken) => {
            setToken(accessToken);
            setPhase('lobby');
          }}
        />
      ) : null}
      {phase === 'lobby' && token ? (
        <LobbyScreen
          token={token}
          onPlayReady={() => setPhase('play')}
          onExcluded={handleExcluded}
        />
      ) : null}
      {phase === 'play' && token ? (
        <PlayScreen token={token} onExcluded={handleExcluded} />
      ) : null}
      {phase === 'excluded' ? (
        <ExcludedScreen
          reason={exclusionReason}
          onLeave={() => setPhase('join')}
        />
      ) : null}
    </SafeAreaProvider>
  );
}