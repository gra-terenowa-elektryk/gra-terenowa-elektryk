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
import { PrimaryButton } from '../components/PrimaryButton';
import { TextField } from '../components/TextField';
import { saveAccessToken } from '../storage/auth';
import { colors, fonts, space, typography } from '../theme/tokens';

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
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit() {
    setFormError(null);
    setFieldErrors({});
    const pointsNum = Number.parseInt(points, 10);
    if (!joinCode.trim() || joinCode.trim().length < 6) {
      setFieldErrors((e) => ({ ...e, join_code: 'Podaj 6-znakowy kod.' }));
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
        join_code: joinCode.trim().toUpperCase(),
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
          <TextField
            label="Kod lobby"
            autoCapitalize="characters"
            autoCorrect={false}
            value={joinCode}
            onChangeText={setJoinCode}
            error={fieldErrors.join_code}
          />
          <TextField
            label="Nazwa drużyny"
            value={teamName}
            onChangeText={setTeamName}
            error={fieldErrors.team_name}
          />
          <View style={styles.originRow}>
            <PrimaryButton
              label="Mieszkaniec"
              variant={origin === 'resident' ? 'primary' : 'secondary'}
              onPress={() => setOrigin('resident')}
              style={styles.originBtn}
            />
            <PrimaryButton
              label="Gość"
              variant={origin === 'visitor' ? 'primary' : 'secondary'}
              onPress={() => setOrigin('visitor')}
              style={styles.originBtn}
            />
          </View>
          <TextField
            label="Liczba punktów do odwiedzenia"
            keyboardType="number-pad"
            value={points}
            onChangeText={setPoints}
            error={fieldErrors.points_to_visit}
          />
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
    marginBottom: space[100],
  },
  originRow: {
    flexDirection: 'row',
    gap: space[200],
  },
  originBtn: {
    flex: 1,
  },
  formError: {
    color: colors.tomato,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
});