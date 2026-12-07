/**
 * IntroDeck
 *
 * Karuzela kroków onboardingu: ikona, tytuł, treść i przejście Dalej / Start.
 */
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon } from './AppIcon';
import { DuoButton } from './DuoButton';
import type { AppIconName } from '../theme/appIcons';
import { colors, fonts, playColors, radius, space, typography } from '../theme/tokens';

export type IntroStep = {
  id: string;
  icon: AppIconName;
  title: string;
  body: string;
};

type IntroDeckProps = {
  steps: readonly IntroStep[];
  doneLabel?: string;
  onDone: () => void;
};

export function IntroDeck({ steps, doneLabel = 'Zaczynamy', onDone }: IntroDeckProps) {
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const last = index === steps.length - 1;
  if (!step) return null;

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.progress}>
        {index + 1} / {steps.length}
      </Text>
      <View style={styles.card}>
        <View style={styles.badge}>
          <AppIcon name={step.icon} size={44} color={colors.forest} />
        </View>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.body}>{step.body}</Text>
      </View>
      <View style={styles.dots}>
        {steps.map((item, dot) => (
          <View
            key={item.id}
            style={[styles.dot, dot === index ? styles.dotOn : null]}
          />
        ))}
      </View>
      <DuoButton
        label={last ? doneLabel : 'Dalej'}
        leadingIcon={last ? 'check' : 'arrow-right'}
        onPress={() => {
          if (last) onDone();
          else setIndex((current) => current + 1);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    justifyContent: 'center',
    gap: space[300],
    padding: space[400],
    backgroundColor: colors.oat,
  },
  progress: {
    color: colors.forestMuted,
    fontSize: typography.label,
    fontFamily: fonts.sansSemi,
    textAlign: 'center',
  },
  card: {
    alignItems: 'center',
    gap: space[200],
    padding: space[400],
    borderRadius: radius.sheet,
    backgroundColor: colors.oatRaised,
  },
  badge: {
    width: 88,
    height: 88,
    borderRadius: radius.sheet,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: playColors.sunSoft,
  },
  title: {
    color: colors.forest,
    fontSize: typography.hero,
    fontFamily: fonts.sansBold,
    textAlign: 'center',
  },
  body: {
    color: colors.forest,
    fontSize: typography.subtitle,
    fontFamily: fonts.sans,
    textAlign: 'center',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: space[100],
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.oatLine,
  },
  dotOn: {
    width: 28,
    backgroundColor: playColors.meadow,
  },
});
