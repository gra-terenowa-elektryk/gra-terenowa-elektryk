import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { PrimaryButton } from '../../components/PrimaryButton';
import { colors, fonts, radius, space, typography } from '../../theme/tokens';
import type { StickyCta } from './playTypes';

type PlayShellProps = {
  children: ReactNode;
  stickyCta?: StickyCta | null;
  message?: string | null;
  busy?: boolean;
};

export function PlayShell({
  children,
  stickyCta,
  message,
  busy,
}: PlayShellProps) {
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.scrollFlex}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {children}
        {message && !stickyCta ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {message}
          </Text>
        ) : null}
      </ScrollView>
      {stickyCta ? (
        <View
          style={[
            styles.ctaBar,
            { paddingBottom: Math.max(insets.bottom, space[200]) },
          ]}
        >
          {message ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {message}
            </Text>
          ) : null}
          <PrimaryButton
            label={stickyCta.label}
            variant={stickyCta.variant ?? 'primary'}
            loading={busy}
            disabled={stickyCta.disabled}
            onPress={stickyCta.onPress}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.oat },
  scrollFlex: { flex: 1 },
  scroll: {
    width: '100%',
    maxWidth: 840,
    alignSelf: 'center',
    padding: space[300],
    gap: space[200],
    paddingBottom: space[400],
  },
  ctaBar: {
    width: '100%',
    maxWidth: 840,
    alignSelf: 'center',
    backgroundColor: colors.oatRaised,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: 1,
    borderTopColor: colors.oatLine,
    paddingHorizontal: space[300],
    paddingTop: space[200],
    gap: space[150],
  },
  error: {
    color: colors.forest,
    fontSize: typography.label,
    fontFamily: fonts.sans,
  },
});
