/**
 * Card
 *
 * Kontener treści z obramowaniem i tłem surface — listy, formularze, sekcje ekranu.
 */
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, space } from '../theme/tokens';

type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Card({ children, style }: CardProps) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.oatRaised,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.oatLine,
    padding: space[200],
    gap: space[100],
  },
});
