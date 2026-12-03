import { StyleSheet, View } from 'react-native';

const SHADOW = 'rgba(6, 56, 33, 0.72)';
const SHADOW_SOFT = 'rgba(8, 74, 44, 0.45)';
const TRUNK = '#063d24';

type TriangleProps = {
  width: number;
  height: number;
  color: string;
};

function UpTriangle({ width, height, color }: TriangleProps) {
  const half = width / 2;
  return (
    <View
      style={{
        width: 0,
        height: 0,
        borderLeftWidth: half,
        borderRightWidth: half,
        borderBottomWidth: height,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
        borderBottomColor: color,
      }}
    />
  );
}

type PineProps = {
  height: number;
};

function Pine({ height }: PineProps) {
  const crown = height * 0.88;
  const tier = crown * 0.52;
  const topW = height * 0.55;
  const midW = height * 0.72;
  return (
    <View style={[styles.pine, { height }]}>
      <UpTriangle width={topW} height={tier * 0.9} color={SHADOW} />
      <View style={styles.pineOverlap}>
        <UpTriangle width={midW} height={tier} color={SHADOW_SOFT} />
      </View>
      <View
        style={[
          styles.trunk,
          {
            width: Math.max(4, height * 0.12),
            height: height * 0.22,
          },
        ]}
      />
    </View>
  );
}

const PINES = [
  { height: 34, marginLeft: 0 },
  { height: 48, marginLeft: 4 },
  { height: 38, marginLeft: 2 },
  { height: 56, marginLeft: 6 },
  { height: 42, marginLeft: 0 },
  { height: 50, marginLeft: 8 },
  { height: 36, marginLeft: 2 },
  { height: 44, marginLeft: 4 },
] as const;

export function JoinHeroScenery() {
  return (
    <View style={styles.root} pointerEvents="none" importantForAccessibility="no">
      <View style={styles.mountains}>
        <View style={[styles.peak, styles.peakLeft]}>
          <UpTriangle width={140} height={52} color={SHADOW_SOFT} />
        </View>
        <View style={[styles.peak, styles.peakCenter]}>
          <UpTriangle width={220} height={76} color={SHADOW} />
        </View>
        <View style={[styles.peak, styles.peakRight]}>
          <UpTriangle width={128} height={44} color={SHADOW_SOFT} />
        </View>
      </View>
      <View style={styles.trees}>
        {PINES.map((pine, index) => (
          <View key={index} style={{ marginLeft: pine.marginLeft }}>
            <Pine height={pine.height} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 88,
    justifyContent: 'flex-end',
  },
  mountains: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  peak: {
    position: 'absolute',
    bottom: 0,
    alignItems: 'center',
  },
  peakLeft: {
    left: -12,
  },
  peakCenter: {
    alignSelf: 'center',
    bottom: -2,
  },
  peakRight: {
    right: -8,
  },
  trees: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingBottom: 2,
    zIndex: 1,
  },
  pine: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  pineOverlap: {
    marginTop: -14,
  },
  trunk: {
    marginTop: -1,
    borderRadius: 2,
    backgroundColor: TRUNK,
  },
});