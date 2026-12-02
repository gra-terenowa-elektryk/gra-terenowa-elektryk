import { useState } from 'react';
import {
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
import { saveAccessToken } from '../storage/auth';
import { colors, fonts, space, typography } from '../theme/tokens';
import { isJoinCode, parseJoinCode } from '../utils/parseJoinCode';
import { QrScanScreen } from './QrScanScreen';

type JoinScreenProps = {
  onJoined: (token: string) => void;
};

export function JoinScreen({ onJoined }: JoinScreenProps) {
  const insets = useSafeAreaInsets();
  const [joinCode, setJoinCode] = useState('');
  const [teamName, setTeamName] = useState('');
  const [origin, setOrigin] = useState<JoinBody['origin']>('resident');
  const [points, setPoints] = useState('5');
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit() {
    setFormError(null);
    setFieldErrors({});
    const parsedCode = parseJoinCode(joinCode) ?? joinCode.trim().toUpperCase();
    const pointsNum = Number.parseInt(points, 10);
    if (!isJoinCode(parsedCode)) {
      setFieldErrors((e) => ({ ...e, join_code: 'Podaj 6-znakowy kod lobby.' }));
      return;
    }
    if (teamName.trim().length < 2) {
      setFieldErrors((e) => ({ ...e, team_name: 'Nazwa: min. 2 znaki.' }));
      return;
    }
    if (!Number.isFinite(pointsNum) || pointsNum < 1) {
      setFieldErrors((e) => ({
        ...e,
        points_to_visit: 'Liczba punktów musi być ≥ 1.',
      }));
      return;
    }

    setLoading(true);
    try {
      const res = await joinTeam({
        join_code: parsedCode,
        team_name: teamName.trim(),
        origin,
        points_to_visit: pointsNum,
      });
      await saveAccessToken(res.data.access_token);
      onJoined(res.data.access_token);
    } catch (err) {
      if (err instanceof ApiError) {
        const code = err.code;
        if (
          code === 'lobby_not_found' ||
          code === 'lobby_not_joinable' ||
          code === 'team_name_taken' ||
          code === 'team_name_not_allowed' ||
          code === 'points_to_visit_out_of_range'
        ) {
          const field =
            code === 'points_to_visit_out_of_range'
              ? 'points_to_visit'
              : code === 'team_name_taken' || code === 'team_name_not_allowed'
                ? 'team_name'
                : 'join_code';
          setFieldErrors({ [field]: err.message });
        } else {
          setFormError(err.message);
        }
      } else {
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
          <Text style={styles.title}>Dołącz do gry</Text>
          <Text style={styles.lead}>
            Wpisz kod z panelu organizatora albo zeskanuj QR.
          </Text>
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
            <TextField
              label="Liczba punktów do odwiedzenia"
              keyboardType="number-pad"
              value={points}
              onChangeText={setPoints}
              error={fieldErrors.points_to_visit}
              style={styles.monoInput}
            />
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
    padding: space[300],
    gap: space[200],
    paddingBottom: space[300],
  },
  ctaBar: {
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
  lead: {
    fontSize: typography.body,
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
    color: colors.tomato,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
});
