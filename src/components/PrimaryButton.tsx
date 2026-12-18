import {useRef} from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {colors} from '../theme/colors';
import {fonts} from '../theme/fonts';
import {pressIn, pressOut} from '../theme/motion';
import {hapticHeavy, hapticLight, hapticSuccess} from '../utils/haptics';

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'danger' | 'secondary' | 'ghost';
  style?: StyleProp<ViewStyle>;
  haptic?: 'light' | 'success' | 'heavy' | 'none';
};

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  style,
  haptic,
}: PrimaryButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const palette =
    variant === 'danger'
      ? {
          bg: colors.danger,
          text: colors.text,
          border: 'transparent',
        }
      : variant === 'secondary'
        ? {
            bg: colors.surfaceAlt,
            text: colors.text,
            border: colors.borderStrong,
          }
        : variant === 'ghost'
          ? {
              bg: 'transparent',
              text: colors.textMuted,
              border: colors.border,
            }
          : {
              bg: colors.primary,
              text: colors.primaryInk,
              border: 'transparent',
            };

  const resolvedHaptic =
    haptic ??
    (variant === 'danger'
      ? 'heavy'
      : variant === 'primary'
        ? 'success'
        : 'light');

  return (
    <Animated.View style={[{transform: [{scale}]}, style]}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled || loading}
        onPress={() => {
          if (resolvedHaptic === 'light') {
            hapticLight();
          } else if (resolvedHaptic === 'success') {
            hapticSuccess();
          } else if (resolvedHaptic === 'heavy') {
            hapticHeavy();
          }
          onPress();
        }}
        onPressIn={() => pressIn(scale)}
        onPressOut={() => pressOut(scale)}
        style={[
          styles.button,
          variant === 'primary' && styles.primaryShadow,
          {
            backgroundColor: palette.bg,
            borderColor: palette.border,
          },
          (disabled || loading) && styles.disabled,
        ]}>
        {loading ? (
          <ActivityIndicator color={palette.text} />
        ) : (
          <Text style={[styles.label, {color: palette.text}]}>{label}</Text>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderWidth: 1,
  },
  primaryShadow: {
    shadowColor: colors.primary,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 6,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  disabled: {
    opacity: 0.4,
  },
});
