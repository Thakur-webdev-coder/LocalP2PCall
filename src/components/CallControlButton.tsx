import {useRef} from 'react';
import {Animated, Pressable, StyleSheet, Text, View} from 'react-native';
import {colors} from '../theme/colors';
import {fonts} from '../theme/fonts';
import {pressIn, pressOut} from '../theme/motion';
import {hapticHeavy, hapticLight} from '../utils/haptics';
import {CallIcon, type CallIconName} from './icons/CallIcons';

type CallControlButtonProps = {
  label: string;
  icon: CallIconName;
  onPress: () => void;
  active?: boolean;
  danger?: boolean;
};

export function CallControlButton({
  label,
  icon,
  onPress,
  active = false,
  danger = false,
}: CallControlButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const bg = danger
    ? colors.danger
    : active
      ? colors.primary
      : colors.surfaceBright;
  const fg = danger ? colors.text : active ? colors.primaryInk : colors.text;

  return (
    <Animated.View style={{transform: [{scale}]}}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => {
          if (danger) {
            hapticHeavy();
          } else {
            hapticLight();
          }
          onPress();
        }}
        onPressIn={() => pressIn(scale)}
        onPressOut={() => pressOut(scale)}
        style={({pressed}) => [styles.wrap, pressed && styles.pressed]}>
        <View
          style={[
            styles.circle,
            {backgroundColor: bg},
            danger && styles.dangerCircle,
            active && !danger && styles.activeCircle,
            !active && !danger && styles.idleCircle,
          ]}>
          <CallIcon name={icon} color={fg} size={danger ? 26 : 22} />
        </View>
        <Text style={[styles.label, danger && styles.dangerLabel]}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 8,
    width: 68,
  },
  circle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idleCircle: {
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  activeCircle: {
    shadowColor: colors.primary,
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 5,
  },
  dangerCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    shadowColor: colors.danger,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 7,
  },
  label: {
    color: colors.textMuted,
    fontFamily: fonts.medium,
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  dangerLabel: {
    color: colors.danger,
  },
  pressed: {
    opacity: 0.88,
  },
});
