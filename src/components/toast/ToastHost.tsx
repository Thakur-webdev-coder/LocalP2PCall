import {useEffect, useRef, useState} from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from '../../theme/colors';
import {fonts} from '../../theme/fonts';
import {
  hideToast,
  setToastListener,
  type ToastPayload,
  type ToastTone,
} from './toastBus';

const TONE_DOT: Record<ToastTone, string> = {
  error: colors.danger,
  warning: colors.warning,
  info: colors.teal,
  success: colors.success,
};

export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-20)).current;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setToastListener(payload => {
      if (hideTimer.current != null) {
        clearTimeout(hideTimer.current);
        hideTimer.current = null;
      }
      setToast(payload);
    });
    return () => {
      setToastListener(null);
      if (hideTimer.current != null) {
        clearTimeout(hideTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    if (toast == null) {
      return;
    }

    opacity.setValue(0);
    translateY.setValue(-20);
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        friction: 8,
        tension: 80,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start();

    const duration = toast.durationMs ?? (toast.action != null ? 5000 : 2800);
    hideTimer.current = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 140,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: -16,
          duration: 140,
          useNativeDriver: true,
        }),
      ]).start(({finished}) => {
        if (finished) {
          hideToast();
        }
      });
    }, duration);

    return () => {
      if (hideTimer.current != null) {
        clearTimeout(hideTimer.current);
        hideTimer.current = null;
      }
    };
  }, [opacity, toast, translateY]);

  if (toast == null) {
    return null;
  }

  const tone = toast.tone ?? 'error';
  const label =
    toast.title != null && toast.message.length > 0
      ? toast.message
      : toast.title ?? toast.message;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, {paddingTop: insets.top + 8}]}>
      <Animated.View
        style={[
          styles.toast,
          {
            opacity,
            transform: [{translateY}],
          },
        ]}>
        <Pressable
          accessibilityRole="button"
          onPress={hideToast}
          style={styles.row}>
          <View style={[styles.dot, {backgroundColor: TONE_DOT[tone]}]} />
          <Text style={styles.text} numberOfLines={2}>
            {label}
          </Text>
          {toast.action != null ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => {
                const action = toast.action;
                hideToast();
                action?.onPress();
              }}>
              <Text style={styles.action}>{toast.action.label}</Text>
            </Pressable>
          ) : null}
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 1000,
    elevation: 1000,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  toast: {
    maxWidth: 420,
    width: '100%',
    borderRadius: 22,
    backgroundColor: colors.toast,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.3,
    shadowRadius: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  text: {
    flex: 1,
    color: colors.toastInk,
    fontFamily: fonts.semibold,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.2,
    lineHeight: 19,
  },
  action: {
    color: colors.toastInk,
    fontFamily: fonts.bold,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});
