/**
 * JoinHeroScenery
 *
 * Dekoracyjna scenografia SVG (góry, drzewa) pod banerem ekranu dołączania.
 */
import { StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { AppIcon } from './AppIcon';
import { space } from '../theme/tokens';

const MOUNTAIN_FAR = '#064e2e';
const MOUNTAIN_NEAR = '#053d24';
const TREE = '#042f1c';

const TREES = [26, 34, 30, 38, 28, 32, 26] as const;

export function JoinHeroScenery() {
  return (
    <View style={styles.strip} pointerEvents="none" importantForAccessibility="no">
      <Svg
        style={styles.mountains}
        viewBox="0 0 400 48"
        preserveAspectRatio="none"
        accessible={false}
      >
        <Polygon points="0,48 72,22 136,48" fill={MOUNTAIN_FAR} />
        <Polygon points="96,48 200,6 304,48" fill={MOUNTAIN_NEAR} />
        <Polygon points="268,48 344,18 400,48" fill={MOUNTAIN_FAR} />
      </Svg>
      <View style={styles.treeRow}>
        {TREES.map((size, index) => (
          <AppIcon key={index} name="pine-tree" size={size} color={TREE} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    height: 72,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    marginTop: space[100],
  },
  mountains: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 12,
    height: 48,
    width: '100%',
  },
  treeRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: space[150],
    paddingBottom: space[50],
    zIndex: 1,
  },
});