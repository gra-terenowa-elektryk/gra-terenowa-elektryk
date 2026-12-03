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
import {
  colors,
  fonts,
  radius,
  size,
  space,
  typography,
} from '../theme/tokens';
import { useReducedMotion } from '../theme/useReducedMotion';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

type PrimaryButtonProps = PressableProps & {
  label: string;
  leadingMark?: string;
  variant?: ButtonVariant;
  loading?: boolean;
};

function indicatorColor(variant: ButtonVariant): string {
  switch (variant) {
    case 'primary':
      return colors.onTomato;
    case 'secondary':
    case 'ghost':
      return colors.forest;
    default: {
      const _exhaustive: never = variant;
      return _exhaustive;
    }
  }
}

function labelStyle(variant: ButtonVariant) {
  switch (variant) {
    case 'primary':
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
  variant: ButtonVariant,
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

export function PrimaryButton({
  label,
  leadingMark,
  variant = 'primary',
  loading = false,
  disabled,
  style,
  accessibilityState,
  ...rest
}: PrimaryButtonProps) {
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
      ) : leadingMark ? (
        <View style={styles.labelRow}>
          <Text
            style={[styles.mark, labelStyle(variant)]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {leadingMark}
          </Text>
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
    minHeight: space[600],
    borderRadius: radius.control,
    paddingHorizontal: space[300],
    justifyContent: 'center',
    alignItems: 'center',
  },
  primary: {
    minHeight: size.cta,
    backgroundColor: colors.tomatoAction,
  },
  primaryPressed: {
    backgroundColor: colors.tomatoPressed,
  },
  secondary: {
    backgroundColor: colors.oatRaised,
    borderWidth: 1,
    borderColor: colors.oatLine,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  ghostPressed: {
    opacity: 0.72,
  },
  disabled: {
    opacity: 0.55,
  },
  selected: {
    borderWidth: 2,
    borderColor: colors.forest,
    backgroundColor: colors.oatSunken,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[100],
  },
  mark: {
    fontSize: typography.title,
    fontFamily: fonts.sansBold,
  },
  label: {
    textAlign: 'center',
    paddingVertical: space[100],
    fontSize: typography.body,
    fontFamily: fonts.sansSemi,
  },
  onPrimary: {
    color: colors.onTomato,
  },
  onSecondary: {
    color: colors.forest,
  },
  onGhost: {
    color: colors.forest,
  },
});
