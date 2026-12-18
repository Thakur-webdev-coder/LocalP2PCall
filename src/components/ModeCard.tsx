import {useRef} from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {colors} from '../theme/colors';
import {fonts} from '../theme/fonts';
import {pressIn, pressOut} from '../theme/motion';
import {hapticLight} from '../utils/haptics';
import {CallIcon, type CallIconName} from './icons/CallIcons';

type ModeCardProps = {
  title: string;
  description: string;
  accent: string;
  icon: CallIconName;
  onPress: () => void;
  disabled?: boolean;
};

export function ModeCard({
  title,
  description,
  accent,
  icon,
  onPress,
  disabled = false,
}: ModeCardProps) {
  const scale = useRef(new Animated.Value(1)).current;

  return (
    <Animated.View style={{transform: [{scale}]}}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => {
          hapticLight();
          onPress();
        }}
        onPressIn={() => pressIn(scale)}
        onPressOut={() => pressOut(scale)}
        style={({pressed}) => [
          styles.card,
          pressed && styles.pressed,
          disabled && styles.disabled,
        ]}>
        <View style={[styles.glow, {backgroundColor: `${accent}18`}]} />
        <View style={[styles.iconWrap, {borderColor: `${accent}55`}]}>
          <View style={[styles.iconFill, {backgroundColor: `${accent}20`}]}>
            <CallIcon name={icon} color={accent} size={22} />
          </View>
        </View>
        <View style={styles.body}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>
        <View style={[styles.chevronWrap, {backgroundColor: `${accent}18`}]}>
          <Svg width={16} height={16} viewBox="0 0 16 16">
            <Path
              d="M6.2 3.4L10.8 8l-4.6 4.6"
              fill="none"
              stroke={accent}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 96,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 12,
  },
  glow: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    left: -30,
    top: -30,
  },
  iconWrap: {
    marginLeft: 14,
    padding: 2,
    borderRadius: 16,
    borderWidth: 1,
  },
  iconFill: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    paddingVertical: 18,
    paddingHorizontal: 14,
    gap: 5,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  description: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  chevronWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    borderColor: colors.borderStrong,
  },
  disabled: {
    opacity: 0.45,
  },
});
