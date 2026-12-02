import { StyleSheet, Text } from 'react-native';
import { colors, fonts, typography } from '../../../theme/tokens';

export function GpsTask() {
  return (
    <Text style={styles.muted}>
      Zadanie GPS — wyślij po dotarciu w promień punktu.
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
