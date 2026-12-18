import {useEffect, useRef, useState} from 'react';
import {Animated, BackHandler, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {MediaStream, RTCView} from 'react-native-webrtc';
import {CallControlButton} from '../components/CallControlButton';
import {FadeIn} from '../components/FadeIn';
import {GradientScrim} from '../components/GradientScrim';
import {LocalVideoPreview} from '../components/LocalVideoPreview';
import {PulseDot} from '../components/PulseDot';
import {StatusBadge} from '../components/StatusBadge';
import {showAppToast} from '../components/toast/showAppToast';
import {useWebRtcCall} from '../hooks/useWebRtcCall';
import {setPreserveSignalingConnection} from '../services/signaling/connectionLifecycle';
import {colors} from '../theme/colors';
import {fonts} from '../theme/fonts';
import type {CallScreenProps} from '../types/navigation';

function streamUrl(stream: MediaStream | null): string | undefined {
  if (stream == null) {
    return undefined;
  }
  return stream.toURL();
}

function statusLabel(
  callState: string,
  connectionState: string,
): string {
  if (callState === 'reconnecting') {
    return 'reconnecting';
  }
  if (callState === 'failed') {
    return 'failed';
  }
  return connectionState;
}

export function CallScreen({navigation, route}: CallScreenProps) {
  const insets = useSafeAreaInsets();
  const {mode, deviceName, peerName, signalingHost, signalingPort} =
    route.params;
  const endingRef = useRef(false);
  const allowLeaveRef = useRef(false);
  const confirmVisibleRef = useRef(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const connectedGlow = useRef(new Animated.Value(0)).current;
  const {
    localStream,
    remoteStream,
    connectionState,
    callState,
    failureReason,
    media,
    error,
    toggleMic,
    toggleCamera,
    flipCamera,
    toggleSpeaker,
    endCall,
  } = useWebRtcCall({
    mode,
    deviceName,
    peerName,
    signalingHost,
    signalingPort,
    enabled: true,
  });

  const hideEndConfirm = () => {
    confirmVisibleRef.current = false;
    setConfirmEnd(false);
  };

  const showEndConfirm = () => {
    confirmVisibleRef.current = true;
    setConfirmEnd(true);
  };

  const leaveToLobby = async (title?: string, message?: string) => {
    if (endingRef.current) {
      return;
    }
    endingRef.current = true;
    allowLeaveRef.current = true;
    hideEndConfirm();
    setPreserveSignalingConnection(false);
    await endCall();
    navigation.replace(mode === 'host' ? 'Host' : 'Client', {deviceName});
    if (title != null && message != null) {
      showAppToast(title, message, {tone: 'warning'});
    }
  };

  useEffect(() => {
    const onHardwareBack = () => {
      if (endingRef.current) {
        return false;
      }
      if (confirmVisibleRef.current) {
        hideEndConfirm();
      } else {
        showEndConfirm();
      }
      return true;
    };
    const backSub = BackHandler.addEventListener(
      'hardwareBackPress',
      onHardwareBack,
    );
    const removeNav = navigation.addListener('beforeRemove', event => {
      if (allowLeaveRef.current || endingRef.current) {
        return;
      }
      event.preventDefault();
      showEndConfirm();
    });
    return () => {
      backSub.remove();
      removeNav();
    };
  }, [navigation]);

  useEffect(() => {
    if (error != null && callState !== 'failed') {
      showAppToast('WebRTC error', error);
    }
  }, [callState, error]);

  useEffect(() => {
    if (callState !== 'failed' || endingRef.current) {
      return;
    }
    const reason = failureReason ?? 'unknown';
    const message =
      reason === 'peer_left'
        ? `${peerName} left the call.`
        : reason === 'heartbeat_timeout'
          ? 'Lost contact with the peer (heartbeat timeout).'
          : reason === 'reconnect_timeout'
            ? 'Could not restore the call in time.'
            : reason === 'network_lost'
              ? 'Network was lost during the call.'
              : error ?? `Call failed (${reason}).`;
    void leaveToLobby('Call ended', message);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callState, error, failureReason, peerName]);

  const isLive =
    callState === 'connected' && connectionState === 'connected';

  useEffect(() => {
    if (!isLive) {
      connectedGlow.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(connectedGlow, {
          toValue: 1,
          duration: 1600,
          useNativeDriver: true,
        }),
        Animated.timing(connectedGlow, {
          toValue: 0,
          duration: 1600,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [connectedGlow, isLive]);

  const label = statusLabel(callState, connectionState);
  const statusTone =
    isLive
      ? ('success' as const)
      : callState === 'failed' || connectionState === 'failed'
        ? ('danger' as const)
        : ('warning' as const);

  const remoteUrl = streamUrl(remoteStream);
  const localUrl = streamUrl(localStream);

  return (
    <View style={styles.root}>
      <View style={styles.remotePane}>
        {remoteUrl != null ? (
          <RTCView
            streamURL={remoteUrl}
            style={styles.remoteVideo}
            objectFit="cover"
            zOrder={0}
          />
        ) : (
          <View style={styles.remotePlaceholderBox}>
            <PulseDot size={10} />
            <Text style={styles.waitingEyebrow}>
              {callState === 'reconnecting' ? 'Reconnecting' : 'Linking peers'}
            </Text>
            <Text style={styles.remotePlaceholder}>
              {callState === 'reconnecting'
                ? 'Trying ICE restart / signaling recovery…'
                : 'Waiting for remote video…'}
            </Text>
          </View>
        )}

        <GradientScrim height={160} from="top" intensity={0.78} />
        <GradientScrim height={120} from="bottom" intensity={0.55} />

        <View style={[styles.topBar, {paddingTop: insets.top + 10}]}>
          <View style={styles.peerBlock}>
            <View style={styles.peerNameRow}>
              {isLive ? (
                <Animated.View
                  style={[
                    styles.liveHalo,
                    {
                      opacity: connectedGlow.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.35, 0.85],
                      }),
                    },
                  ]}
                />
              ) : null}
              <Text style={styles.peerName} numberOfLines={1}>
                {peerName}
              </Text>
            </View>
            <StatusBadge
              label={isLive ? `LAN · ${label}` : label}
              tone={statusTone}
              pulse={isLive || connectionState === 'connecting'}
            />
          </View>
        </View>

        <FadeIn delay={120}>
          <LocalVideoPreview
            streamURL={localUrl}
            cameraEnabled={media.cameraEnabled}
            usingFrontCamera={media.usingFrontCamera}
            top={insets.top + 12}
          />
        </FadeIn>
      </View>

      <FadeIn delay={80}>
        <View
          style={[
            styles.controls,
            {paddingBottom: Math.max(insets.bottom, 18)},
          ]}>
          <View style={styles.dockHandle} />
          <View style={styles.controlRow}>
            <CallControlButton
              label={media.micEnabled ? 'Mute' : 'Unmute'}
              icon={media.micEnabled ? 'mic' : 'micOff'}
              active={!media.micEnabled}
              onPress={toggleMic}
            />
            <CallControlButton
              label={media.cameraEnabled ? 'Video' : 'Cam off'}
              icon={media.cameraEnabled ? 'video' : 'videoOff'}
              active={!media.cameraEnabled}
              onPress={toggleCamera}
            />
            <CallControlButton label="Flip" icon="flip" onPress={flipCamera} />
            <CallControlButton
              label={media.speakerOn ? 'Speaker' : 'Phone'}
              icon={media.speakerOn ? 'speaker' : 'earpiece'}
              active={media.speakerOn}
              onPress={toggleSpeaker}
            />
            <CallControlButton
              label="End"
              icon="end"
              danger
              onPress={() => {
                void leaveToLobby();
              }}
            />
          </View>
        </View>
      </FadeIn>
      {confirmEnd ? (
        <View style={styles.confirmScrim}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>End this call?</Text>
            <Text style={styles.confirmBody}>
              {peerName} will be disconnected.
            </Text>
            <View style={styles.confirmActions}>
              <Pressable
                accessibilityRole="button"
                onPress={hideEndConfirm}
                style={styles.stayButton}>
                <Text style={styles.stayLabel}>Stay</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  void leaveToLobby();
                }}
                style={styles.endButton}>
                <Text style={styles.endLabel}>End call</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  remotePane: {
    flex: 1,
    backgroundColor: '#030605',
  },
  remoteVideo: {
    ...StyleSheet.absoluteFill,
  },
  remotePlaceholderBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: colors.backgroundMid,
  },
  waitingEyebrow: {
    color: colors.primary,
    fontFamily: fonts.semibold,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 3.2,
    textTransform: 'uppercase',
  },
  remotePlaceholder: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 16,
    textAlign: 'center',
    paddingHorizontal: 28,
    lineHeight: 22,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 148,
    paddingHorizontal: 16,
  },
  peerBlock: {
    gap: 10,
  },
  peerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  liveHalo: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.9,
    shadowRadius: 8,
  },
  peerName: {
    flexShrink: 1,
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.6,
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: {width: 0, height: 2},
    textShadowRadius: 8,
  },
  controls: {
    paddingTop: 12,
    paddingHorizontal: 10,
    backgroundColor: colors.glass,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  dockHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
    marginBottom: 14,
  },
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  confirmScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    zIndex: 20,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 22,
    backgroundColor: colors.surfaceSolid,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 20,
    gap: 8,
  },
  confirmTitle: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  confirmBody: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  stayButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stayLabel: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 15,
    fontWeight: '600',
  },
  endButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  endLabel: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 15,
    fontWeight: '600',
  },
});
