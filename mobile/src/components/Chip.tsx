/**
 * Chip
 *
 * Mała etykieta statusu lub metadanych (np. w rozgrywce).
 */
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, space, typography } from '../theme/tokens';

type ChipProps = {
  label: string;
};

export function Chip({ label }: ChipProps) {
  return (
    <View style={styles.chip}>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.oatSunken,
    borderColor: colors.oatLine,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: space[100],
    paddingVertical: space[50],
  },
  label: {
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
    color: colors.forest,
  },
});
