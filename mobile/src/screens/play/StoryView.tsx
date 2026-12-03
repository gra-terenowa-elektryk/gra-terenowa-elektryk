import { StyleSheet, Text } from 'react-native';
import { Card } from '../../components/Card';
import { colors, fonts, typography } from '../../theme/tokens';

type StoryViewProps = {
  storyText: string;
};

export function StoryView({ storyText }: StoryViewProps) {
  return (
    <Card>
      <Text style={styles.title}>Tajna wiadomość</Text>
      <Text style={styles.body}>{storyText}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: typography.body,
    fontFamily: fonts.sansSemi,
    color: colors.forest,
  },
  body: {
    color: colors.forest,
    fontSize: typography.body,
    fontFamily: fonts.sans,
    lineHeight: 22,
  },
});
