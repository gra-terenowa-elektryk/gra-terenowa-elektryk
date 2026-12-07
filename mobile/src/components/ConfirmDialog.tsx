/**
 * ConfirmDialog
 *
 * Modal potwierdzenia (React Native): tytuł, opis, Anuluj i akcja główna z DuoButton.
 * Zamykanie przez scrim wyłączone przy busy.
 */
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { DuoButton } from './DuoButton';
import { colors, fonts, radius, space, typography } from '../theme/tokens';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
};

export function ConfirmDialog({
  visible,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Anuluj',
  onConfirm,
  onCancel,
  busy,
}: ConfirmDialogProps) {
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onCancel();
      }}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={styles.scrim}
          onPress={() => {
            if (!busy) onCancel();
          }}
        />
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
          <View style={styles.actions}>
            <DuoButton
              label={cancelLabel}
              variant="ghost"
              disabled={busy}
              onPress={onCancel}
              style={styles.actionBtn}
            />
            <DuoButton
              label={confirmLabel}
              disabled={busy}
              loading={busy}
              onPress={onConfirm}
              style={styles.actionBtn}
            />
          </View>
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
  actions: {
    flexDirection: 'row',
    gap: space[100],
  },
  actionBtn: {
    flex: 1,
    minHeight: space[500],
  },
});