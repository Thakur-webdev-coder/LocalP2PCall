import {useEffect, useRef, type ReactNode} from 'react';
import {Animated, type StyleProp, type ViewStyle} from 'react-native';
import {runEnter} from '../theme/motion';

type FadeInProps = {
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
};

export function FadeIn({children, delay = 0, style}: FadeInProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    runEnter(opacity, translateY, delay);
  }, [delay, opacity, translateY]);

  return (
    <Animated.View
      style={[style, {opacity, transform: [{translateY}]}]}>
      {children}
    </Animated.View>
  );
}
