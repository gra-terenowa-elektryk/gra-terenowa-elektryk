import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/PrimaryButton';
import { colors, fonts, radius, space, typography } from '../../theme/tokens';

type Props = {
  visible: boolean;
  title: string;
  description: string;
  onClose: () => void;
};

export function PlayResultDialog({ visible, title, description, onClose }: Props) {
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.scrim} onPress={onClose} />
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
          <PrimaryButton label="OK" leadingIcon="check" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: space[300],
    backgroundColor: 'rgba(26, 47, 34, 0.45)',
  },
  scrim: {
    ...StyleSheet.absoluteFill,
  },
  card: {
    gap: space[200],
    padding: space[300],
    borderRadius: radius.sheet,
    backgroundColor: colors.oatRaised,
    borderWidth: 1,
    borderColor: colors.oatLine,
  },
  title: {
    color: colors.forest,
    fontSize: typography.title,
    fontFamily: fonts.sansBold,
    textAlign: 'center',
  },
  description: {
    color: colors.forest,
    fontSize: typography.body,
    fontFamily: fonts.sans,
    lineHeight: 22,
    textAlign: 'center',
  },
});