import { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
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
import { joinTeam, type JoinBody } from '../api/teams';
import { Card } from '../components/Card';
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { clearTeamLocalData, saveAccessToken } from '../storage/auth';
import { colors, fonts, space, typography } from '../theme/tokens';
import { isJoinCode, parseJoinCode } from '../utils/parseJoinCode';
import { QrScanScreen } from './QrScanScreen';
import { createLogger } from '../logging/logger';

const log = createLogger('app');

type JoinScreenProps = {
  onJoined: (token: string) => void;
};

export function JoinScreen({ onJoined }: JoinScreenProps) {
  const insets = useSafeAreaInsets();
  const [joinCode, setJoinCode] = useState('');
  const [teamName, setTeamName] = useState('');
  const [origin, setOrigin] = useState<JoinBody['origin']>('resident');
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit() {
    setFormError(null);
    setFieldErrors({});
    const parsedCode = parseJoinCode(joinCode) ?? joinCode.trim().toUpperCase();
    if (!isJoinCode(parsedCode)) {
      setFieldErrors((e) => ({
        ...e,
        join_code: 'Podaj 6-znakowy kod lobby.',
      }));
      return;
    }
    if (teamName.trim().length < 2 || teamName.trim().length > 24) {
      setFieldErrors((e) => ({
        ...e,
        team_name: 'Nazwa drużyny musi mieć od 2 do 24 znaków.',
      }));
      return;
    }
    setLoading(true);
    try {
      await clearTeamLocalData();
      const res = await joinTeam({
        join_code: parsedCode,
        team_name: teamName.trim(),
        origin,
      });
      await saveAccessToken(res.data.access_token);
      log.info('join_ok', { joinCode: parsedCode, origin });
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

  if (scanning) {
    return (
      <QrScanScreen
        onCancel={() => setScanning(false)}
        onCode={(code) => {
          setJoinCode(code);
          setFieldErrors((e) => {
            const next = { ...e };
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
          <Text style={styles.eyebrow}>GRA TERENOWA · PŁOCK</Text>
          <Text style={styles.title}>Odkrywaj miasto ze swoją drużyną</Text>
          <Text style={styles.lead}>
            Wpisz kod od organizatora albo zeskanuj QR. Po pobraniu trasy możesz
            grać także bez internetu.
          </Text>
          <View style={styles.partnerMark}>
            <Image
              source={require('../../assets/erasmus-school-logo.jpg')}
              style={styles.partnerLogo}
              resizeMode="contain"
              accessible
              accessibilityLabel="Logo szkoły partnerskiej w programie Erasmus+"
            />
            <Text style={styles.partnerCaption}>
              Projekt realizowany w ramach programu Erasmus+.
            </Text>
          </View>
          <Card>
            <TextField
              label="Kod lobby"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={6}
              value={joinCode}
              onChangeText={(text) => setJoinCode(text.toUpperCase())}
              error={fieldErrors.join_code}
              style={styles.monoInput}
            />
            <PrimaryButton
              label="Skanuj kod QR"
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
            <Text style={styles.originLabel}>Skąd jesteście</Text>
            <View style={styles.originRow}>
              <PrimaryButton
                label="Mieszkaniec"
                variant={origin === 'resident' ? 'secondary' : 'ghost'}
                onPress={() => setOrigin('resident')}
                style={styles.originBtn}
                accessibilityState={{ selected: origin === 'resident' }}
              />
              <PrimaryButton
                label="Gość"
                variant={origin === 'visitor' ? 'secondary' : 'ghost'}
                onPress={() => setOrigin('visitor')}
                style={styles.originBtn}
                accessibilityState={{ selected: origin === 'visitor' }}
              />
            </View>
          </Card>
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
          <PrimaryButton
            label="Dołącz"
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
  title: {
    fontSize: typography.title,
    fontFamily: fonts.sansBold,
    color: colors.forest,
  },
  eyebrow: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.mono,
  },
  lead: {
    fontSize: typography.body,
    fontFamily: fonts.sans,
    color: colors.forestMuted,
  },
  partnerMark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[150],
    alignSelf: 'flex-start',
    maxWidth: 520,
    padding: space[100],
    borderRadius: 12,
    backgroundColor: colors.oatRaised,
  },
  partnerLogo: {
    width: 88,
    height: 88,
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  partnerCaption: {
    flexShrink: 1,
    maxWidth: 280,
    fontSize: typography.label,
    fontFamily: fonts.sans,
    color: colors.forestMuted,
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
