import { StyleSheet, Text } from 'react-native';
import { colors, fonts, typography } from '../../../theme/tokens';

export function GpsTask() {
  return (
    <Text style={styles.muted}>
      Jesteście blisko? Naciśnij przycisk na dole.
    </Text>
  );
}

const styles = StyleSheet.create({
  muted: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
});
