import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { space } from '../../../theme/tokens';

type Option = { id: string; label: string };

type ChoiceTaskProps = {
  options: Option[];
  selectedIds: string[];
  onToggle: (id: string) => void;
};

export function ChoiceTask({
  options,
  selectedIds,
  onToggle,
}: ChoiceTaskProps) {
  return (
    <View style={styles.options}>
      {options.map((opt) => (
        <PrimaryButton
          key={opt.id}
          label={opt.label}
          variant={selectedIds.includes(opt.id) ? 'secondary' : 'ghost'}
          onPress={() => onToggle(opt.id)}
          accessibilityState={{ selected: selectedIds.includes(opt.id) }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  options: { gap: space[100] },
});
