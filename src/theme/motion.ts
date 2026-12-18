import {Animated} from 'react-native';

export const springs = {
  pressIn: {toValue: 0.97, speed: 50, bounciness: 0, useNativeDriver: true},
  pressOut: {toValue: 1, speed: 18, bounciness: 7, useNativeDriver: true},
  enter: {friction: 9, tension: 70, useNativeDriver: true},
} as const;

export function pressIn(scale: Animated.Value): void {
  Animated.spring(scale, {
    toValue: springs.pressIn.toValue,
    speed: springs.pressIn.speed,
    bounciness: springs.pressIn.bounciness,
    useNativeDriver: true,
  }).start();
}

export function pressOut(scale: Animated.Value): void {
  Animated.spring(scale, {
    toValue: springs.pressOut.toValue,
    speed: springs.pressOut.speed,
    bounciness: springs.pressOut.bounciness,
    useNativeDriver: true,
  }).start();
}

export function runEnter(
  opacity: Animated.Value,
  translateY: Animated.Value,
  delayMs = 0,
): void {
  opacity.setValue(0);
  translateY.setValue(18);
  Animated.parallel([
    Animated.timing(opacity, {
      toValue: 1,
      duration: 420,
      delay: delayMs,
      useNativeDriver: true,
    }),
    Animated.spring(translateY, {
      toValue: 0,
      friction: springs.enter.friction,
      tension: springs.enter.tension,
      delay: delayMs,
      useNativeDriver: true,
    }),
  ]).start();
}
