import { StyleSheet, Text, View } from 'react-native';
import { Card } from '../../components/Card';
import { PrimaryButton } from '../../components/PrimaryButton';
import { TextField } from '../../components/TextField';
import type { GamePackStep, StepLocalState } from '../../game/types';
import { colors, fonts, playColors, radius, space, typography } from '../../theme/tokens';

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
  onRequestClue: (index: 1 | 2 | 3, cost: number) => void;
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
  onRequestClue,
  busy,
  nextClueCost,
}: DiscoveryViewProps) {
  const clueCost = nextClueCost ? `−${nextClueCost}` : 'za darmo';
  const hasReveal = Boolean(
    local.revealLetterMask ||
      local.revealPlaceName ||
      local.revealLat != null ||
      local.revealExtraClue,
  );
  return (
    <View style={styles.stack}>
      <View style={styles.clueCard}>
        <Text style={styles.kicker}>Wskazówka</Text>
        <Text style={styles.clue}>
          {isResident ? step.clue_text : visitorReveal || 'Idź do zaznaczonego miejsca.'}
        </Text>
      </View>
      {hasReveal ? (
        <View style={styles.hintCard}>
          <Text style={styles.kickerDark}>Podpowiedź</Text>
          {local.revealPlaceName ? (
            <Text style={styles.revealTitle}>{local.revealPlaceName}</Text>
          ) : null}
          {local.revealLetterMask ? (
            <Text style={styles.reveal}>{local.revealLetterMask}</Text>
          ) : null}
          {local.revealExtraClue ? (
            <Text style={styles.body}>{local.revealExtraClue}</Text>
          ) : null}
          {local.revealLat != null ? (
            <Text style={styles.body}>Miejsce jest na mapie.</Text>
          ) : null}
        </View>
      ) : null}

      {canNavigate ? (
        <PrimaryButton
          label="Nawiguj"
          leadingIcon="navigation"
          variant="secondary"
          disabled={navigateDisabled}
          onPress={onNavigate}
        />
      ) : null}

      {isResident && local.cluesUsed < 3 ? (
        <PrimaryButton
          label={`Podpowiedź ${local.cluesUsed + 1} · ${clueCost}`}
          leadingIcon="lightbulb-on-outline"
          variant="secondary"
          disabled={busy}
          onPress={() =>
            onRequestClue(
              (local.cluesUsed + 1) as 1 | 2 | 3,
              nextClueCost,
            )
          }
        />
      ) : null}

      <Card>
        <Text style={styles.sectionTitle}>Jesteście na miejscu?</Text>
        {step.confirm_by !== 'gps' ? (
          <TextField
            label="Nazwa miejsca"
            value={placeName}
            onChangeText={onPlaceNameChange}
          />
        ) : (
          <Text style={styles.muted}>Naciśnij przycisk na dole.</Text>
        )}
        {step.confirm_by === 'either' ? (
          <Text style={styles.muted}>Wpisz nazwę albo zostań przy GPS.</Text>
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[200] },
  clueCard: {
    gap: space[100],
    padding: space[300],
    borderRadius: radius.sheet,
    backgroundColor: colors.oatRaised,
  },
  hintCard: {
    gap: space[100],
    padding: space[300],
    borderRadius: radius.sheet,
    backgroundColor: playColors.sunSoft,
  },
  kicker: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
  },
  kickerDark: {
    color: colors.forest,
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
  },
  clue: {
    color: colors.forest,
    fontSize: typography.subtitle,
    fontFamily: fonts.sansSemi,
    lineHeight: 28,
  },
  revealTitle: {
    color: colors.forest,
    fontSize: typography.title,
    fontFamily: fonts.sansBold,
  },
  body: {
    color: colors.forest,
    fontSize: typography.body,
    fontFamily: fonts.sans,
    lineHeight: 22,
  },
  reveal: {
    color: colors.forest,
    fontSize: typography.title,
    fontFamily: fonts.monoSemi,
    letterSpacing: 2,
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
