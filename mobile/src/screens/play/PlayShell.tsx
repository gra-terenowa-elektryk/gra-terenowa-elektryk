import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { PrimaryButton } from '../../components/PrimaryButton';
import { colors, fonts, radius, space, typography } from '../../theme/tokens';
import type { PlayUtilityAction, StickyCta } from './playTypes';

type PlayShellProps = {
  children: ReactNode;
  stickyCta?: StickyCta | null;
  utilityStart?: PlayUtilityAction | null;
  utilityEnd?: PlayUtilityAction | null;
  onRequestLeave?: () => void;
  leaveDisabled?: boolean;
  message?: string | null;
  busy?: boolean;
};

export function PlayShell({
  children,
  stickyCta,
  utilityStart,
  utilityEnd,
  onRequestLeave,
  leaveDisabled,
  message,
  busy,
}: PlayShellProps) {
  const insets = useSafeAreaInsets();
  const showCtaBar = Boolean(
    stickyCta || utilityStart || utilityEnd || onRequestLeave,
  );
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
      {showCtaBar ? (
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
          {utilityStart || utilityEnd ? (
            <View style={styles.utilityRow}>
              {utilityStart ? (
                <PrimaryButton
                  label={utilityStart.label}
                  leadingIcon={utilityStart.icon}
                  variant={utilityStart.variant ?? 'secondary'}
                  disabled={utilityStart.disabled}
                  loading={utilityStart.loading}
                  onPress={utilityStart.onPress}
                  style={styles.utilityBtn}
                />
              ) : (
                <View style={styles.utilityBtn} />
              )}
              {utilityEnd ? (
                <PrimaryButton
                  label={utilityEnd.label}
                  leadingIcon={utilityEnd.icon}
                  variant={utilityEnd.variant ?? 'secondary'}
                  disabled={utilityEnd.disabled}
                  loading={utilityEnd.loading}
                  onPress={utilityEnd.onPress}
                  style={styles.utilityBtn}
                />
              ) : null}
            </View>
          ) : null}
          {stickyCta ? (
            <PrimaryButton
              label={stickyCta.label}
              leadingIcon={stickyCta.icon}
              variant={stickyCta.variant ?? 'primary'}
              loading={busy}
              disabled={stickyCta.disabled}
              onPress={stickyCta.onPress}
            />
          ) : null}
          {onRequestLeave ? (
            <PrimaryButton
              label="Wyjdź z gry"
              leadingIcon="door-open"
              variant="ghost"
              disabled={leaveDisabled}
              onPress={onRequestLeave}
            />
          ) : null}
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
  utilityRow: {
    flexDirection: 'row',
    gap: space[100],
  },
  utilityBtn: {
    flex: 1,
    minHeight: space[500],
  },
});
