import { StyleSheet, Text, View } from 'react-native';
import { Card } from '../../components/Card';
import { PrimaryButton } from '../../components/PrimaryButton';
import { TextField } from '../../components/TextField';
import type { GamePackStep, StepLocalState } from '../../game/types';
import { colors, fonts, space, typography } from '../../theme/tokens';

type DiscoveryViewProps = {
  step: GamePackStep;
  local: StepLocalState;
  isResident: boolean;
  visitorReveal: string | null;
  placeName: string;
  onPlaceNameChange: (value: string) => void;
  canNavigate: boolean;
  navigateDisabled: boolean;
  onNavigate: () => void;
  onClue: (index: 1 | 2 | 3) => void;
  busy: boolean;
  nextClueCost: number;
};

export function DiscoveryView({
  step,
  local,
  isResident,
  visitorReveal,
  placeName,
  onPlaceNameChange,
  canNavigate,
  navigateDisabled,
  onNavigate,
  onClue,
  busy,
  nextClueCost,
}: DiscoveryViewProps) {
  return (
    <View style={styles.stack}>
      <Card>
        {isResident ? (
          <Text style={styles.clue}>{step.clue_text}</Text>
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
      </Card>

      {canNavigate ? (
        <PrimaryButton
          label="Nawiguj"
          variant="secondary"
          disabled={navigateDisabled}
          onPress={onNavigate}
        />
      ) : null}

      {isResident && local.cluesUsed < 3 ? (
        <PrimaryButton
          label={`Podpowiedź ${local.cluesUsed + 1}${nextClueCost ? ` (−${nextClueCost} pkt)` : ' (bez opłaty)'}`}
          variant="secondary"
          disabled={busy}
          onPress={() => onClue((local.cluesUsed + 1) as 1 | 2 | 3)}
        />
      ) : null}

      <Card>
        <Text style={styles.sectionTitle}>Potwierdź miejsce</Text>
        {step.confirm_by !== 'gps' ? (
          <TextField
            label="Nazwa miejsca"
            value={placeName}
            onChangeText={onPlaceNameChange}
          />
        ) : (
          <Text style={styles.muted}>
            Użyj „Lokalizuj”, gdy jesteś przy punkcie.
          </Text>
        )}
        {step.confirm_by === 'either' ? (
          <Text style={styles.muted}>
            Wpisz nazwę miejsca albo zostaw pole puste, aby potwierdzić pozycję
            GPS.
          </Text>
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[200] },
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
  sectionTitle: {
    fontSize: typography.body,
    fontFamily: fonts.sansSemi,
    color: colors.forest,
  },
  muted: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
});
