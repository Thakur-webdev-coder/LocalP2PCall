import {StyleSheet, View} from 'react-native';
import Svg, {Defs, LinearGradient, Rect, Stop} from 'react-native-svg';

type GradientScrimProps = {
  height: number;
  from?: 'top' | 'bottom';
  intensity?: number;
};

/** Soft cinematic fade over video — SVG so we stay dependency-light. */
export function GradientScrim({
  height,
  from = 'top',
  intensity = 0.72,
}: GradientScrimProps) {
  const id = from === 'top' ? 'scrimTop' : 'scrimBottom';
  const start = from === 'top' ? intensity : 0;
  const end = from === 'top' ? 0 : intensity;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.wrap,
        {height},
        from === 'top' ? styles.top : styles.bottom,
      ]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#030605" stopOpacity={start} />
            <Stop offset="1" stopColor="#030605" stopOpacity={end} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  top: {
    top: 0,
  },
  bottom: {
    bottom: 0,
  },
});
