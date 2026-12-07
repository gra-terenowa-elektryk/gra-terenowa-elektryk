/**
 * DuoButton
 *
 * Przycisk akcji w aplikacji gracza (styl tactile Duo, React Native Pressable).
 * Warianty: primary, blue, secondary, ghost. Opcjonalna ikona i stan loading.
 */
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { AppIconName } from '../theme/appIcons';
import {
  colors,
  fonts,
  radius,
  size,
  space,
  typography,
} from '../theme/tokens';
import { AppIcon } from './AppIcon';
import { useReducedMotion } from '../theme/useReducedMotion';

type DuoButtonVariant = 'primary' | 'secondary' | 'ghost' | 'blue';

type DuoButtonProps = PressableProps & {
  label: string;
  leadingIcon?: AppIconName;
  variant?: DuoButtonVariant;
  loading?: boolean;
};

function indicatorColor(variant: DuoButtonVariant): string {
  switch (variant) {
    case 'primary':
    case 'blue':
      return colors.onPrimary;
    case 'secondary':
    case 'ghost':
      return colors.ink;
    default: {
      const _exhaustive: never = variant;
      return _exhaustive;
    }
  }
}

function labelStyle(variant: DuoButtonVariant) {
  switch (variant) {
    case 'primary':
    case 'blue':
      return styles.onPrimary;
    case 'secondary':
      return styles.onSecondary;
    case 'ghost':
      return styles.onGhost;
    default: {
      const _exhaustive: never = variant;
      return _exhaustive;
    }
  }
}

function containerStyle(
  variant: DuoButtonVariant,
  pressed: boolean,
  disabled: boolean,
  reduceMotion: boolean,
): StyleProp<ViewStyle>[] {
  const base: StyleProp<ViewStyle>[] = [
    styles.base,
    disabled ? styles.disabled : null,
  ];
  switch (variant) {
    case 'primary':
      return [
        ...base,
        styles.primary,
        pressed && !reduceMotion ? styles.primaryPressed : null,
      ];
    case 'blue':
      return [
        ...base,
        styles.blue,
        pressed && !reduceMotion ? styles.bluePressed : null,
      ];
    case 'secondary':
      return [...base, styles.secondary];
    case 'ghost':
      return [
        ...base,
        styles.ghost,
        pressed && !reduceMotion ? styles.ghostPressed : null,
      ];
    default: {
      const _exhaustive: never = variant;
      return _exhaustive;
    }
  }
}

function iconColor(variant: DuoButtonVariant): string {
  return indicatorColor(variant);
}

export function DuoButton({
  label,
  leadingIcon,
  variant = 'primary',
  loading = false,
  disabled,
  style,
  accessibilityState,
  ...rest
}: DuoButtonProps) {
  const reduceMotion = useReducedMotion();
  const isDisabled = Boolean(disabled || loading);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        ...accessibilityState,
        disabled: isDisabled,
        busy: loading,
      }}
      disabled={isDisabled}
      style={(state) => [
        containerStyle(variant, state.pressed, isDisabled, reduceMotion),
        accessibilityState?.selected ? styles.selected : null,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={indicatorColor(variant)} />
      ) : leadingIcon ? (
        <View style={styles.labelRow}>
          <AppIcon name={leadingIcon} size={22} color={iconColor(variant)} />
          <Text style={[styles.label, labelStyle(variant)]}>{label}</Text>
        </View>
      ) : (
        <Text style={[styles.label, labelStyle(variant)]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: size.cta,
    borderRadius: radius.sheet,
    paddingHorizontal: space[300],
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  primary: {
    backgroundColor: colors.duoGreen,
    borderColor: colors.duoGreen,
    borderBottomColor: colors.duoGreenPressed,
    borderBottomWidth: 4,
  },
  primaryPressed: {
    transform: [{ translateY: 2 }],
    borderBottomWidth: 2,
  },
  blue: {
    backgroundColor: colors.duoBlue,
    borderColor: colors.duoBlue,
    borderBottomColor: '#075487',
    borderBottomWidth: 4,
  },
  bluePressed: {
    transform: [{ translateY: 2 }],
    borderBottomWidth: 2,
  },
  secondary: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderBottomColor: '#cbd5e1',
    borderBottomWidth: 4,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderBottomWidth: 2,
    minHeight: space[600],
  },
  ghostPressed: {
    opacity: 0.72,
  },
  disabled: {
    opacity: 0.55,
  },
  selected: {
    borderColor: colors.duoBlue,
    backgroundColor: colors.duoBlueSoft,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[100],
  },
  label: {
    textAlign: 'center',
    paddingVertical: space[100],
    fontSize: typography.body,
    fontFamily: fonts.display,
    fontWeight: '700',
  },
  onPrimary: {
    color: colors.onPrimary,
  },
  onSecondary: {
    color: colors.ink,
    fontFamily: fonts.sansSemi,
  },
  onGhost: {
    color: colors.ink,
    fontFamily: fonts.sansSemi,
  },
});