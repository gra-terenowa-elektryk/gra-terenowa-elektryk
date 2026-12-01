import { Linking, Platform } from 'react-native';

export async function openMapsNavigation(
  lat: number,
  lng: number,
  label?: string,
): Promise<void> {
  const encoded = label ? encodeURIComponent(label) : `${lat},${lng}`;
  const url =
    Platform.OS === 'ios'
      ? `maps://?daddr=${lat},${lng}`
      : Platform.OS === 'android'
        ? `geo:${lat},${lng}?q=${lat},${lng}(${encoded})`
        : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

  const can = await Linking.canOpenURL(url);
  if (!can) {
    await Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
    );
    return;
  }
  await Linking.openURL(url);
}