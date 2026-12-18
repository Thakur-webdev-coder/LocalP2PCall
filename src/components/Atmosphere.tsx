import {useEffect, useRef} from 'react';
import {Animated, Dimensions, StyleSheet, View} from 'react-native';
import Svg, {Circle, Defs, Line, LinearGradient, Stop} from 'react-native-svg';
import {colors} from '../theme/colors';

const {width, height} = Dimensions.get('window');

/** Layered mesh wash with slow breathing orbs — not a flat fill. */
export function Atmosphere() {
  const drift = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const driftLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 14000,
          useNativeDriver: true,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 14000,
          useNativeDriver: true,
        }),
      ]),
    );
    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1,
          duration: 4200,
          useNativeDriver: true,
        }),
        Animated.timing(breathe, {
          toValue: 0,
          duration: 4200,
          useNativeDriver: true,
        }),
      ]),
    );
    driftLoop.start();
    breatheLoop.start();
    return () => {
      driftLoop.stop();
      breatheLoop.stop();
    };
  }, [breathe, drift]);

  const orbShift = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 18],
  });
  const orbScale = breathe.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.08],
  });
  const orbOpacity = breathe.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 0.9],
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.base} />
      <View style={styles.vignette} />

      <Animated.View
        style={[
          styles.orbTop,
          {
            opacity: orbOpacity,
            transform: [{translateX: orbShift}, {scale: orbScale}],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.orbBottom,
          {
            opacity: orbOpacity,
            transform: [
              {
                translateX: drift.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -14],
                }),
              },
              {scale: orbScale},
            ],
          },
        ]}
      />
      <View style={styles.orbAccent} />

      <Svg
        width={width}
        height={height}
        style={StyleSheet.absoluteFill}
        pointerEvents="none">
        <Defs>
          <LinearGradient id="meshFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.primary} stopOpacity="0.14" />
            <Stop offset="1" stopColor={colors.primary} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        {MESH_LINES.map((line, index) => (
          <Line
            key={`l-${index}`}
            x1={line.x1}
            y1={line.y1}
            x2={line.x2}
            y2={line.y2}
            stroke="url(#meshFade)"
            strokeWidth={1}
          />
        ))}
        {MESH_NODES.map((node, index) => (
          <Circle
            key={`n-${index}`}
            cx={node.cx}
            cy={node.cy}
            r={node.r}
            fill={colors.primary}
            opacity={node.opacity}
          />
        ))}
      </Svg>

      <View style={styles.scan} />
    </View>
  );
}

const MESH_LINES = [
  {x1: width * 0.08, y1: height * 0.18, x2: width * 0.42, y2: height * 0.28},
  {x1: width * 0.42, y1: height * 0.28, x2: width * 0.78, y2: height * 0.2},
  {x1: width * 0.42, y1: height * 0.28, x2: width * 0.55, y2: height * 0.42},
  {x1: width * 0.78, y1: height * 0.2, x2: width * 0.9, y2: height * 0.36},
  {x1: width * 0.12, y1: height * 0.55, x2: width * 0.38, y2: height * 0.48},
  {x1: width * 0.38, y1: height * 0.48, x2: width * 0.68, y2: height * 0.58},
];

const MESH_NODES = [
  {cx: width * 0.08, cy: height * 0.18, r: 2.2, opacity: 0.35},
  {cx: width * 0.42, cy: height * 0.28, r: 3, opacity: 0.5},
  {cx: width * 0.78, cy: height * 0.2, r: 2.2, opacity: 0.3},
  {cx: width * 0.55, cy: height * 0.42, r: 2, opacity: 0.25},
  {cx: width * 0.38, cy: height * 0.48, r: 2.4, opacity: 0.32},
  {cx: width * 0.68, cy: height * 0.58, r: 2, opacity: 0.22},
];

const styles = StyleSheet.create({
  base: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
  },
  vignette: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'transparent',
    borderWidth: 0,
    // Soft center lift via overlapping washes below.
  },
  orbTop: {
    position: 'absolute',
    top: -120,
    right: -80,
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: 'rgba(198, 255, 110, 0.11)',
  },
  orbBottom: {
    position: 'absolute',
    bottom: -40,
    left: -120,
    width: 360,
    height: 360,
    borderRadius: 180,
    backgroundColor: 'rgba(61, 220, 151, 0.09)',
  },
  orbAccent: {
    position: 'absolute',
    top: height * 0.35,
    left: width * 0.35,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(198, 255, 110, 0.035)',
  },
  scan: {
    position: 'absolute',
    top: height * 0.22,
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(198, 255, 110, 0.08)',
  },
});
