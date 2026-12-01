import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, radius, space, typography } from '../theme/tokens';

type TextFieldProps = TextInputProps & {
  label: string;
  error?: string | null;
};

export function TextField({ label, error, style, ...rest }: TextFieldProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.forestMuted}
        style={[styles.input, error ? styles.inputError : null, style]}
        accessibilityLabel={label}
        {...rest}
      />
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: space[100],
  },
  label: {
    fontSize: typography.label,
    color: colors.forest,
    fontWeight: '500',
  },
  input: {
    minHeight: space[600],
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.oatLine,
    backgroundColor: colors.oatSunken,
    paddingHorizontal: space[200],
    fontSize: typography.body,
    color: colors.forest,
  },
  inputError: {
    borderColor: colors.tomato,
  },
  error: {
    fontSize: typography.label,
    color: colors.tomato,
  },
});