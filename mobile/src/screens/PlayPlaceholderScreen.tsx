import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, space, typography } from '../theme/tokens';

export function PlayPlaceholderScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.inner}>
        <Text style={styles.title}>Rozgrywka</Text>
        <Text style={styles.body}>
          Paczka trasy jest zapisana na urządzeniu. Kolejny etap: ekran bieżącego kroku,
          skrzynka i synchronizacja offline.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.oat,
  },
  inner: {
    padding: space[300],
    gap: space[200],
  },
  title: {
    fontSize: typography.title,
    fontWeight: '700',
    color: colors.forest,
  },
  body: {
    fontSize: typography.body,
    color: colors.forest,
    lineHeight: 22,
  },
});