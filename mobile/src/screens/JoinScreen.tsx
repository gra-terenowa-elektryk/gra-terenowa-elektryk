import { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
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
import { joinTeam } from '../api/teams';
import { JoinHeroScenery } from '../components/JoinHeroScenery';
import { DuoButton } from '../components/DuoButton';
import { TextField } from '../components/TextField';
import { createLogger } from '../logging/logger';
import { clearTeamLocalData, saveAccessToken } from '../storage/auth';
import { devResetAppStorage } from '../storage/devReset';
import { APP_NAME } from '../lib/branding';
import { colors, fonts, playColors, radius, space, typography } from '../theme/tokens';
import { isJoinCode, parseJoinCode } from '../utils/parseJoinCode';
import { hasSeenJoinIntro, JoinOnboarding, markJoinIntroSeen } from './JoinOnboarding';
import { PlayLoading } from './play/PlayLoading';
import { QrScanScreen } from './QrScanScreen';

const log = createLogger('app');

type JoinScreenProps = {
  onJoined: (token: string) => void;
};

export function JoinScreen({ onJoined }: JoinScreenProps) {
  const insets = useSafeAreaInsets();
  const [joinCode, setJoinCode] = useState('');
  const [teamName, setTeamName] = useState('');
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [introReady, setIntroReady] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    void hasSeenJoinIntro()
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

  async function handleDevReset() {
    if (typeof __DEV__ !== 'undefined' && !__DEV__) return;
    await devResetAppStorage();
    setJoinCode('');
    setTeamName('');
    setFormError(null);
    setFieldErrors({});
    setScanning(false);
    setLoading(false);
    setShowIntro(true);
    setIntroReady(true);
    log.info('dev_reset_from_join');
  }

  const partnerLogo = (
    <Image
      source={require('../../assets/erasmus-school-logo.png')}
      style={styles.partnerLogo}
      resizeMode="contain"
      accessible={!__DEV__}
      accessibilityRole="image"
      accessibilityLabel="Logo szkoły partnerskiej w programie Erasmus+"
    />
  );

  async function handleSubmit() {
    setFormError(null);
    setFieldErrors({});
    const parsedCode = parseJoinCode(joinCode) ?? joinCode.trim().toUpperCase();
    if (!isJoinCode(parsedCode)) {
      setFieldErrors((current) => ({
        ...current,
        join_code: 'Wpisz 6 znaków kodu.',
      }));
      return;
    }
    if (teamName.trim().length < 2 || teamName.trim().length > 24) {
      setFieldErrors((current) => ({
        ...current,
        team_name: 'Nazwa: od 2 do 24 znaków.',
      }));
      return;
    }
    setLoading(true);
    try {
      await clearTeamLocalData();
      const res = await joinTeam({
        join_code: parsedCode,
        team_name: teamName.trim(),
        origin: 'resident',
      });
      await saveAccessToken(res.data.access_token);
      log.info('join_ok', { joinCode: parsedCode });
      onJoined(res.data.access_token);
    } catch (err) {
      if (err instanceof ApiError) {
        log.warn('join_failed', { code: err.code, status: err.status });
        const code = err.code;
        if (
          code === 'lobby_not_found' ||
          code === 'lobby_not_joinable' ||
          code === 'team_name_taken' ||
          code === 'team_name_not_allowed'
        ) {
          const field =
            code === 'team_name_taken' || code === 'team_name_not_allowed'
              ? 'team_name'
              : 'join_code';
          setFieldErrors({ [field]: err.message });
        } else {
          setFormError(err.message);
        }
      } else {
        log.error('join_error', { message: String(err) });
        setFormError('Nie udało się dołączyć. Sprawdź sieć.');
      }
    } finally {
      setLoading(false);
    }
  }

  if (!introReady) return <PlayLoading title="Cześć!" detail="Otwieramy grę." />;
  if (showIntro) {
    return (
      <JoinOnboarding
        onDone={() => {
          setShowIntro(false);
          void markJoinIntroSeen();
        }}
      />
    );
  }

  if (scanning) {
    return (
      <QrScanScreen
        onCancel={() => setScanning(false)}
        onCode={(code) => {
          setJoinCode(code);
          setFieldErrors((current) => {
            const next = { ...current };
            delete next.join_code;
            return next;
          });
          setScanning(false);
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={space[200]}
      >
        <ScrollView
          style={styles.scrollFlex}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.hero}>
            <View style={styles.heroBody}>
              <Text style={styles.kicker}>{APP_NAME}</Text>
              <Text style={styles.title}>Dołącz</Text>
              <Text style={styles.lead}>
                Kod i nazwa drużyny. Reszta poczeka na starcie.
              </Text>
            </View>
            <JoinHeroScenery />
          </View>
          <View style={styles.form}>
            <TextField
              label="Kod"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={6}
              value={joinCode}
              onChangeText={(text) => setJoinCode(text.toUpperCase())}
              error={fieldErrors.join_code}
              style={styles.monoInput}
            />
            <DuoButton
              label="Skanuj QR"
              leadingIcon="qrcode-scan"
              variant="secondary"
              onPress={() => setScanning(true)}
            />
            <TextField
              label="Nazwa drużyny"
              maxLength={24}
              value={teamName}
              onChangeText={setTeamName}
              error={fieldErrors.team_name}
            />
          </View>
          <View style={styles.partnerMark}>
            {__DEV__ ? (
              <Pressable
                onPress={() => void handleDevReset()}
                accessibilityRole="button"
                accessibilityLabel="Logo szkoły partnerskiej w programie Erasmus+"
                accessibilityHint="Tryb deweloperski: reset jak przy pierwszym uruchomieniu"
              >
                {partnerLogo}
              </Pressable>
            ) : (
              partnerLogo
            )}
            <Text style={styles.partnerCaption}>
              Wykonano w ramach projektu Erasmus+.
            </Text>
          </View>
        </ScrollView>
        <View
          style={[
            styles.ctaBar,
            { paddingBottom: Math.max(insets.bottom, space[200]) },
          ]}
        >
          {formError ? (
            <Text style={styles.formError} accessibilityLiveRegion="polite">
              {formError}
            </Text>
          ) : null}
          <DuoButton
            label="Dołącz"
            leadingIcon="login"
            loading={loading}
            onPress={() => void handleSubmit()}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.oat,
  },
  flex: {
    flex: 1,
  },
  scrollFlex: { flex: 1 },
  scroll: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    padding: space[300],
    gap: space[200],
    paddingBottom: space[300],
  },
  hero: {
    overflow: 'hidden',
    borderRadius: radius.sheet,
    backgroundColor: playColors.meadow,
    paddingHorizontal: space[300],
    paddingTop: space[300],
    paddingBottom: space[150],
  },
  heroBody: {
    gap: space[50],
  },
  kicker: {
    color: playColors.inkOnMeadow,
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
  },
  title: {
    color: playColors.inkOnMeadow,
    fontSize: typography.hero,
    fontFamily: fonts.displayExtra,
  },
  lead: {
    color: playColors.inkOnMeadow,
    fontSize: typography.body,
    fontFamily: fonts.sans,
  },
  form: {
    gap: space[200],
    padding: space[300],
    borderRadius: radius.sheet,
    backgroundColor: colors.oatRaised,
  },
  ctaBar: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    backgroundColor: colors.oatRaised,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: 1,
    borderTopColor: colors.oatLine,
    paddingHorizontal: space[300],
    paddingTop: space[200],
    gap: space[150],
  },
  partnerMark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[150],
    alignSelf: 'flex-start',
  },
  partnerLogo: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  partnerCaption: {
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
    color: colors.forestMuted,
  },
  monoInput: {
    fontFamily: fonts.mono,
    letterSpacing: 2,
  },
  formError: {
    color: colors.forest,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
});
