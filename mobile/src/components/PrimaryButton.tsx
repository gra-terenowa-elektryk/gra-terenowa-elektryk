import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
} from 'react-native';
import { colors, radius, space, typography } from '../theme/tokens';

type PrimaryButtonProps = PressableProps & {
  label: string;
  variant?: 'primary' | 'secondary';
  loading?: boolean;
};

export function PrimaryButton({
  label,
  variant = 'primary',
  loading = false,
  disabled,
  ...rest
}: PrimaryButtonProps) {
  const isPrimary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        isPrimary ? styles.primary : styles.secondary,
        (disabled || loading) && styles.disabled,
        pressed && isPrimary && styles.primaryPressed,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? colors.onTomato : colors.forest} />
      ) : (
        <Text style={[styles.label, isPrimary ? styles.onPrimary : styles.onSecondary]}>
          {label}
        </Text>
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
    backgroundColor: colors.tomato,
  },
  primaryPressed: {
    backgroundColor: colors.tomatoPressed,
  },
  secondary: {
    backgroundColor: colors.oatRaised,
    borderWidth: 1,
    borderColor: colors.oatLine,
  },
  disabled: {
    opacity: 0.55,
  },
  label: {
    fontSize: typography.body,
    fontWeight: '600',
  },
  onPrimary: {
    color: colors.onTomato,
  },
  onSecondary: {
    color: colors.forest,
  },
});