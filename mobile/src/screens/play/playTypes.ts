export type StickyCta = {
  label: string;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  onPress: () => void;
};

export type PlayUtilityAction = {
  mark?: string;
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  onPress: () => void;
};
