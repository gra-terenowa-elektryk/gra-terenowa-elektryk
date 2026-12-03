import type { AppIconName } from '../../theme/appIcons';

export type StickyCta = {
  label: string;
  icon?: AppIconName;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  onPress: () => void;
};

export type PlayUtilityAction = {
  icon?: AppIconName;
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  onPress: () => void;
};
