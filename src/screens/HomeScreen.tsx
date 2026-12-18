import {useCallback, useEffect, useRef, useState} from 'react';
import {
  Animated,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type HostInstance,
  type ScrollViewInstance,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Atmosphere} from '../components/Atmosphere';
import {FadeIn} from '../components/FadeIn';
import {ModeCard} from '../components/ModeCard';
import {PulseDot} from '../components/PulseDot';
import {showAppToast} from '../components/toast/showAppToast';
import {useAppPermissions} from '../hooks/useAppPermissions';
import {colors} from '../theme/colors';
import {fonts} from '../theme/fonts';
import {typography} from '../theme/typography';
import type {HomeScreenProps} from '../types/navigation';

export function HomeScreen({navigation}: HomeScreenProps) {
  const insets = useSafeAreaInsets();
  const [deviceName, setDeviceName] = useState('');
  const [busy, setBusy] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [inputFocused, setInputFocused] = useState(false);
  const {requestCallPermissions} = useAppPermissions();
  const enter = useRef(new Animated.Value(0)).current;
  const brandPulse = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const inputShellRef = useRef<HostInstance | null>(null);
  const scrollY = useRef(0);
  const keyboardHeightRef = useRef(0);

  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 820,
      useNativeDriver: true,
    }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(brandPulse, {
          toValue: 1,
          duration: 2400,
          useNativeDriver: true,
        }),
        Animated.timing(brandPulse, {
          toValue: 0,
          duration: 2400,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [brandPulse, enter]);

  const ensureInputVisible = useCallback(() => {
    const kb = keyboardHeightRef.current;
    if (kb <= 0 || inputShellRef.current == null) {
      return;
    }
    inputShellRef.current.measureInWindow((_x, y, _w, h) => {
      const windowHeight = Dimensions.get('window').height;
      const keyboardTop = windowHeight - kb;
      const inputBottom = y + h;
      const overflow = inputBottom - keyboardTop + 20;
      if (overflow > 0) {
        scrollRef.current?.scrollTo({
          y: Math.max(0, scrollY.current + overflow),
          animated: true,
        });
      }
    });
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, event => {
      const next = event.endCoordinates.height;
      keyboardHeightRef.current = next;
      setKeyboardHeight(next);
      // Wait one frame for padding to apply, then nudge only if covered.
      requestAnimationFrame(() => {
        setTimeout(ensureInputVisible, Platform.OS === 'ios' ? 40 : 80);
      });
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      keyboardHeightRef.current = 0;
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [ensureInputVisible]);

  const ensureReady = useCallback(async (): Promise<boolean> => {
    const trimmed = deviceName.trim();
    if (trimmed.length < 2) {
      showAppToast('Device name required', 'Enter at least 2 characters.');
      return false;
    }

    setBusy(true);
    try {
      const granted = await requestCallPermissions();
      if (!granted) {
        showAppToast(
          'Permissions needed',
          'Camera, microphone, and nearby-device access are required for local video calls.',
        );
        return false;
      }
      return true;
    } finally {
      setBusy(false);
    }
  }, [deviceName, requestCallPermissions]);

  const goHost = useCallback(async () => {
    if (!(await ensureReady())) {
      return;
    }
    navigation.navigate('Host', {deviceName: deviceName.trim()});
  }, [deviceName, ensureReady, navigation]);

  const goClient = useCallback(async () => {
    if (!(await ensureReady())) {
      return;
    }
    navigation.navigate('Client', {deviceName: deviceName.trim()});
  }, [deviceName, ensureReady, navigation]);

  const keyboardOpen = keyboardHeight > 0;

  return (
    <View style={styles.root}>
      <Atmosphere />
      <KeyboardAvoidingView
        style={styles.flex}
        // iOS only — Android edge-to-edge is handled via keyboard padding below.
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}>
        <ScrollView
          ref={ref => {
            scrollRef.current = ref;
          }}
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: insets.top + (keyboardOpen ? 16 : 32),
              paddingBottom:
                Math.max(insets.bottom, 24) +
                16 +
                (Platform.OS === 'android' ? keyboardHeight : 0),
              justifyContent: keyboardOpen ? 'flex-start' : 'space-between',
            },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          onScroll={event => {
            scrollY.current = event.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}>
          <Animated.View
            style={[
              styles.hero,
              keyboardOpen && styles.heroCompact,
              {
                opacity: enter,
                transform: [
                  {
                    translateY: enter.interpolate({
                      inputRange: [0, 1],
                      outputRange: [22, 0],
                    }),
                  },
                ],
              },
            ]}>
            <View style={styles.liveRow}>
              <PulseDot />
              <Text style={typography.brandMark}>Lan mesh</Text>
            </View>
            {!keyboardOpen ? (
              <>
                <Animated.Text
                  style={[
                    typography.brand,
                    {
                      opacity: brandPulse.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.92, 1],
                      }),
                    },
                  ]}>
                  Local{'\n'}P2P Call
                </Animated.Text>
                <Text style={styles.tagline}>
                  Peer video on the same Wi‑Fi or hotspot. No cloud. No STUN.
                  Just devices.
                </Text>
              </>
            ) : (
              <Text style={styles.brandCompact}>Local P2P Call</Text>
            )}
          </Animated.View>

          <Animated.View
            style={[
              styles.panel,
              {
                opacity: enter,
                transform: [
                  {
                    translateY: enter.interpolate({
                      inputRange: [0, 1],
                      outputRange: [36, 0],
                    }),
                  },
                ],
              },
            ]}>
            <Text style={typography.label}>Your device</Text>
            <View
              ref={ref => {
                inputShellRef.current = ref;
              }}
              collapsable={false}
              style={[
                styles.inputShell,
                inputFocused && styles.inputShellFocused,
              ]}>
              <TextInput
                autoCapitalize="words"
                autoCorrect={false}
                maxLength={32}
                onBlur={() => setInputFocused(false)}
                onChangeText={setDeviceName}
                onFocus={() => {
                  setInputFocused(true);
                  // Only nudge if already covered; keyboard listener also runs.
                  setTimeout(ensureInputVisible, 100);
                }}
                placeholder="Name this phone"
                placeholderTextColor={colors.textDim}
                style={styles.input}
                value={deviceName}
                returnKeyType="done"
              />
            </View>

            <View style={styles.modes}>
              <FadeIn delay={180}>
                <ModeCard
                  title="Host"
                  description="Advertise on the LAN and accept one caller"
                  accent={colors.primary}
                  icon="host"
                  disabled={busy}
                  onPress={() => {
                    void goHost();
                  }}
                />
              </FadeIn>
              <FadeIn delay={280}>
                <ModeCard
                  title="Client"
                  description="Discover hosts or join with IP and port"
                  accent={colors.teal}
                  icon="client"
                  disabled={busy}
                  onPress={() => {
                    void goClient();
                  }}
                />
              </FadeIn>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    gap: 36,
  },
  hero: {
    gap: 16,
    paddingTop: 8,
  },
  heroCompact: {
    gap: 8,
    paddingTop: 0,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandCompact: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  tagline: {
    ...typography.subtitle,
    maxWidth: 300,
  },
  panel: {
    gap: 12,
    paddingBottom: 8,
  },
  inputShell: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSolid,
    overflow: 'hidden',
  },
  inputShellFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.backgroundLift,
    shadowColor: colors.primary,
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 3,
  },
  input: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.3,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  modes: {
    gap: 12,
    marginTop: 10,
  },
});
