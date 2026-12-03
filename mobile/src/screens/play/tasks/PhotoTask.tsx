import { StyleSheet, Text } from 'react-native';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { colors, fonts, space, typography } from '../../../theme/tokens';

type PhotoTaskProps = {
  hint?: string;
  allowGallery: boolean;
  busy: boolean;
  onGallery: () => void;
};

export function PhotoTask({
  hint,
  allowGallery,
  busy,
  onGallery,
}: PhotoTaskProps) {
  return (
    <>
      {hint ? <Text style={styles.muted}>{hint}</Text> : null}
      {allowGallery ? (
        <PrimaryButton
          label="Wybierz z galerii"
          leadingIcon="image-multiple"
          variant="secondary"
          loading={busy}
          onPress={onGallery}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  muted: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
    marginBottom: space[100],
  },
});
