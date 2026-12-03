import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '../components/PrimaryButton';
import { colors, fonts, space, typography } from '../theme/tokens';
import { parseJoinCode } from '../utils/parseJoinCode';

type QrScanScreenProps = {
  onCode: (joinCode: string) => void;
  onCancel: () => void;
};

export function QrScanScreen({ onCode, onCancel }: QrScanScreenProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);

  if (!permission) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.body}>Sprawdzanie uprawnień aparatu…</Text>
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.permission}>
          <Text style={styles.title}>Aparat do skanu QR</Text>
          <Text style={styles.body}>
            Żeby odczytać kod lobby, aplikacja potrzebuje aparatu. Kod możesz też
            wpisać ręcznie.
          </Text>
          <PrimaryButton
            label="Zezwól na aparat"
            leadingIcon="camera"
            onPress={() => {
              void requestPermission();
            }}
          />
          <PrimaryButton
            label="Wróć"
            leadingIcon="arrow-left"
            variant="ghost"
            onPress={onCancel}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.cameraWrap}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={(result) => {
          if (locked.current) {
            return;
          }
          const code = parseJoinCode(result.data);
          if (!code) {
            setError('Ten QR nie zawiera kodu lobby.');
            return;
          }
          locked.current = true;
          onCode(code);
        }}
      />
      <SafeAreaView style={styles.overlay} edges={['top', 'bottom']}>
        <Text style={styles.overlayTitle}>Zeskanuj kod lobby</Text>
        <View style={styles.frame} accessibilityLabel="Ramka skanera QR" />
        {error ? (
          <Text style={styles.scanError} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : (
          <Text style={styles.hint}>Skieruj aparat na kod z panelu organizatora.</Text>
        )}
        <PrimaryButton
          label="Wpisz kod ręcznie"
          leadingIcon="keyboard-outline"
          variant="secondary"
          onPress={onCancel}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.oat,
    justifyContent: 'center',
    padding: space[300],
  },
  permission: {
    gap: space[300],
  },
  title: {
    fontSize: typography.title,
    fontFamily: fonts.sansBold,
    color: colors.forest,
  },
  body: {
    fontSize: typography.body,
    fontFamily: fonts.sans,
    color: colors.forest,
    lineHeight: 22,
  },
  cameraWrap: {
    flex: 1,
    backgroundColor: colors.forest,
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    padding: space[300],
  },
  overlayTitle: {
    fontSize: typography.title,
    fontFamily: fonts.sansBold,
    color: colors.oat,
    textAlign: 'center',
  },
  frame: {
    alignSelf: 'center',
    width: 240,
    height: 240,
    borderWidth: 2,
    borderColor: colors.oat,
    borderRadius: 16,
  },
  hint: {
    textAlign: 'center',
    color: colors.oat,
    fontFamily: fonts.sans,
    fontSize: typography.label,
  },
  scanError: {
    textAlign: 'center',
    color: colors.oat,
    fontFamily: fonts.sansSemi,
    fontSize: typography.body,
  },
});
