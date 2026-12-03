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

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

type PrimaryButtonProps = PressableProps & {
  label: string;
  leadingIcon?: AppIconName;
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

function iconColor(variant: ButtonVariant): string {
  return indicatorColor(variant);
}

export function PrimaryButton({
  label,
  leadingIcon,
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
      ) : leadingIcon ? (
        <View style={styles.labelRow}>
          <AppIcon
            name={leadingIcon}
            size={22}
            color={iconColor(variant)}
          />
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
