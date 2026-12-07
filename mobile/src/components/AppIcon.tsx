/**
 * AppIcon
 *
 * Ikona z mapy appIcons (MaterialCommunityIcons) — spójny zestaw w całej aplikacji.
 */
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { AppIconName } from '../theme/appIcons';

type AppIconProps = {
  name: AppIconName;
  size: number;
  color: string;
};

export function AppIcon({ name, size, color }: AppIconProps) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}