import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon } from '../../components/AppIcon';
import { PrimaryButton } from '../../components/PrimaryButton';
import { colors, fonts, playColors, radius, space, typography } from '../../theme/tokens';

type PlayLoadingProps = {
  title: string;
  detail?: string | null;
  onRetry?: () => void;
};

export function PlayLoading({ title, detail, onRetry }: PlayLoadingProps) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.badge}>
        <AppIcon
          name="star-four-points"
          size={44}
          color={playColors.inkOnMeadow}
        />
      </View>
      <Text style={styles.title}>{title}</Text>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      <ActivityIndicator color={playColors.meadow} size="large" />
      {onRetry ? (
        <PrimaryButton
          label="Spróbuj ponownie"
          leadingIcon="refresh"
          variant="secondary"
          onPress={onRetry}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[200],
    padding: space[400],
    backgroundColor: colors.oat,
  },
  badge: {
    width: 96,
    height: 96,
    borderRadius: radius.sheet,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: playColors.meadow,
  },
  title: {
    color: colors.forest,
    fontSize: typography.title,
    fontFamily: fonts.sansBold,
    textAlign: 'center',
  },
  detail: {
    color: colors.forestMuted,
    fontSize: typography.body,
    fontFamily: fonts.sans,
    textAlign: 'center',
  },
});
