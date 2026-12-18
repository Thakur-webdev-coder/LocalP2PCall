import {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, type AppStateStatus} from 'react-native';
import type {MediaStream} from 'react-native-webrtc';
import {LocalP2P, type LocalP2PEvent} from '../native/LocalP2P';
import {
  createCallReadyPayload,
  createPingPayload,
  HEARTBEAT_INTERVAL_MS,
  isCallReadyPayload,
  isHeartbeatPayload,
  isHeartbeatTimedOut,
} from '../services/call/heartbeat';
import {
  canAttemptReconnect,
  reconnectDelayMs,
} from '../services/call/reconnectPolicy';
import {
  clearSignalingInbox,
  subscribeSignalingInbox,
} from '../services/signaling/signalingInbox';
import {
  WebRtcSession,
  type WebRtcConnectionState,
} from '../services/webrtc/WebRtcSession';
import {
  initialCallMachineContext,
  reduceCallState,
  type CallMachineContext,
} from '../state/callStateMachine';
import type {AppMode, CallFailureReason, MediaControlsState} from '../types/call';

const INITIAL_MEDIA: MediaControlsState = {
  micEnabled: true,
  cameraEnabled: true,
  speakerOn: true,
  usingFrontCamera: true,
};

type UseWebRtcCallArgs = {
  mode: AppMode;
  deviceName: string;
  peerName: string;
  signalingHost?: string;
  signalingPort?: number;
  enabled: boolean;
};

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, ms);
  });
}

export function useWebRtcCall({
  mode,
  deviceName,
  peerName,
  signalingHost,
  signalingPort,
  enabled,
}: UseWebRtcCallArgs) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [connectionState, setConnectionState] =
    useState<WebRtcConnectionState>('new');
  const [media, setMedia] = useState<MediaControlsState>(INITIAL_MEDIA);
  const [error, setError] = useState<string | null>(null);
  const [machine, setMachine] = useState<CallMachineContext>(() =>
    reduceCallState(initialCallMachineContext, {type: 'NEGOTIATION_STARTED'}),
  );
  const [endingReason, setEndingReason] = useState<CallFailureReason | null>(
    null,
  );

  const sessionRef = useRef<WebRtcSession | null>(null);
  const endedRef = useRef(false);
  const everConnectedRef = useRef(false);
  const reconnectingRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const reconnectStartedAtRef = useRef(0);
  const lastPongAtRef = useRef(Date.now());
  const pingSeqRef = useRef(0);
  const networkUpRef = useRef(true);
  const appActiveRef = useRef(AppState.currentState === 'active');
  const connectionStateRef = useRef<WebRtcConnectionState>('new');
  const peerNameRef = useRef(peerName);
  const signalingHostRef = useRef(signalingHost);
  const signalingPortRef = useRef(signalingPort);
  peerNameRef.current = peerName;
  signalingHostRef.current = signalingHost;
  signalingPortRef.current = signalingPort;

  const dispatch = useCallback((event: Parameters<typeof reduceCallState>[1]) => {
    setMachine(prev => reduceCallState(prev, event));
  }, []);

  const failCallRef = useRef<(reason: CallFailureReason, message?: string) => void>(
    () => undefined,
  );
  failCallRef.current = (reason, message) => {
    if (endedRef.current) {
      return;
    }
    endedRef.current = true;
    reconnectingRef.current = false;
    setEndingReason(reason);
    dispatch({type: 'FAIL', reason});
    setConnectionState('failed');
    if (message != null) {
      setError(message);
    }
  };

  const beginReconnectRef = useRef<
    (trigger: 'ice' | 'signaling' | 'network') => Promise<void>
  >(async () => undefined);

  beginReconnectRef.current = async trigger => {
    if (
      endedRef.current ||
      reconnectingRef.current ||
      !everConnectedRef.current
    ) {
      return;
    }
    reconnectingRef.current = true;
    reconnectAttemptRef.current = 0;
    reconnectStartedAtRef.current = Date.now();
    dispatch({type: 'RECONNECT_STARTED'});
    setConnectionState('disconnected');

    while (!endedRef.current) {
      const attempt = reconnectAttemptRef.current;
      const now = Date.now();
      if (
        !canAttemptReconnect({
          attempt,
          startedAtMs: reconnectStartedAtRef.current,
          nowMs: now,
        })
      ) {
        failCallRef.current(
          trigger === 'signaling' ? 'heartbeat_timeout' : 'reconnect_timeout',
          'Could not restore the call before the reconnect timeout.',
        );
        return;
      }

      if (!networkUpRef.current) {
        await sleep(reconnectDelayMs(attempt));
        reconnectAttemptRef.current += 1;
        continue;
      }

      try {
        if (trigger === 'signaling' || trigger === 'network') {
          const host = signalingHostRef.current;
          const port = signalingPortRef.current;
          if (mode === 'client' && host != null && port != null) {
            await LocalP2P.connectToHost(host, port, deviceName);
            await sleep(400);
          }
        }

        if (mode === 'host') {
          await sessionRef.current?.restartIce();
        } else {
          await LocalP2P.sendMessage({
            type: 'ping',
            from: deviceName,
            payload: createPingPayload(pingSeqRef.current),
            timestamp: Date.now(),
          });
        }
      } catch {
        // Retry with backoff.
      }

      await sleep(reconnectDelayMs(attempt));
      if (endedRef.current || !reconnectingRef.current) {
        return;
      }
      reconnectAttemptRef.current += 1;
    }
  };

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let cancelled = false;
    let fgsStopTimer: ReturnType<typeof setTimeout> | null = null;
    endedRef.current = false;
    everConnectedRef.current = false;
    reconnectingRef.current = false;

    const session = new WebRtcSession(mode, deviceName, {
      onLocalStream: stream => {
        if (!cancelled) {
          setLocalStream(stream);
        }
      },
      onRemoteStream: stream => {
        if (!cancelled) {
          setRemoteStream(stream);
        }
      },
      onConnectionState: state => {
        if (cancelled || endedRef.current) {
          return;
        }
        connectionStateRef.current = state;
        setConnectionState(state);
        if (state === 'connected') {
          everConnectedRef.current = true;
          lastPongAtRef.current = Date.now();
          if (reconnectingRef.current) {
            reconnectingRef.current = false;
            dispatch({type: 'RECONNECT_SUCCEEDED'});
          } else {
            dispatch({type: 'MEDIA_CONNECTED'});
          }
        } else if (state === 'disconnected' || state === 'failed') {
          void beginReconnectRef.current('ice');
        } else if (state === 'negotiating' || state === 'connecting') {
          if (!reconnectingRef.current && !everConnectedRef.current) {
            dispatch({type: 'NEGOTIATION_STARTED'});
          }
        }
      },
      onSignalingMessage: message => {
        void LocalP2P.sendMessage(message).catch(() => undefined);
      },
      onError: message => {
        if (!cancelled && !endedRef.current) {
          setError(message);
        }
      },
    });
    sessionRef.current = session;
    let unsubscribeInbox: (() => void) | null = null;

    const nativeSub = LocalP2P.addListener((event: LocalP2PEvent) => {
      if (cancelled || endedRef.current) {
        return;
      }
      if (event.event === 'networkChanged') {
        networkUpRef.current = event.available;
        if (!event.available) {
          void beginReconnectRef.current('network');
        } else if (reconnectingRef.current && mode === 'host') {
          void sessionRef.current?.restartIce();
        }
        return;
      }
      if (event.event === 'peerDisconnected') {
        void beginReconnectRef.current('signaling');
        return;
      }
      if (event.event !== 'message') {
        return;
      }
      try {
        const message = LocalP2P.parseMessage(event.json);
        if (message.type === 'leave') {
          failCallRef.current(
            'peer_left',
            `${peerNameRef.current} left the call.`,
          );
          return;
        }
        if (message.type === 'pong' && isHeartbeatPayload(message.payload)) {
          lastPongAtRef.current = Date.now();
          return;
        }
        if (message.type === 'pong' && isCallReadyPayload(message.payload)) {
          lastPongAtRef.current = Date.now();
          return;
        }
        if (message.type === 'ping' && isCallReadyPayload(message.payload)) {
          lastPongAtRef.current = Date.now();
          void LocalP2P.sendMessage({
            type: 'pong',
            from: deviceName,
            payload: message.payload,
            timestamp: Date.now(),
          }).catch(() => undefined);
          if (mode === 'host' && !everConnectedRef.current) {
            void sessionRef.current?.resendLocalOffer();
          }
          return;
        }
        if (message.type === 'ping' && isHeartbeatPayload(message.payload)) {
          lastPongAtRef.current = Date.now();
          void LocalP2P.sendMessage({
            type: 'pong',
            from: deviceName,
            payload: message.payload,
            timestamp: Date.now(),
          }).catch(() => undefined);
          if (mode === 'host' && reconnectingRef.current) {
            void sessionRef.current?.restartIce();
          }
          return;
        }
        if (message.type === 'join' && mode === 'host' && reconnectingRef.current) {
          void LocalP2P.acceptClient()
            .then(() => sessionRef.current?.restartIce())
            .catch(() => undefined);
        }
      } catch {
        // ignore malformed
      }
    });

    const negotiationTimer = setTimeout(() => {
      if (!cancelled && !endedRef.current && !everConnectedRef.current) {
        failCallRef.current(
          'webrtc_error',
          'Call did not connect before the negotiation timeout.',
        );
      }
    }, 45_000);

    const heartbeatTimer = setInterval(() => {
      if (cancelled || endedRef.current || !appActiveRef.current) {
        return;
      }
      if (!everConnectedRef.current) {
        return;
      }
      if (
        isHeartbeatTimedOut({
          lastPongAtMs: lastPongAtRef.current,
          nowMs: Date.now(),
        })
      ) {
        void beginReconnectRef.current('signaling');
        return;
      }
      pingSeqRef.current += 1;
      void LocalP2P.sendMessage({
        type: 'ping',
        from: deviceName,
        payload: createPingPayload(pingSeqRef.current),
        timestamp: Date.now(),
      }).catch(() => undefined);
    }, HEARTBEAT_INTERVAL_MS);

    const onAppState = (next: AppStateStatus) => {
      appActiveRef.current = next === 'active';
      if (next !== 'active' || endedRef.current || !everConnectedRef.current) {
        return;
      }
      lastPongAtRef.current = Date.now();
      const state = connectionStateRef.current;
      if (reconnectingRef.current) {
        if (mode === 'host') {
          void sessionRef.current?.restartIce();
        }
        return;
      }
      if (state === 'disconnected' || state === 'failed') {
        void beginReconnectRef.current('ice');
      }
    };
    const appSub = AppState.addEventListener('change', onAppState);

    void (async () => {
      try {
        await LocalP2P.startCallForegroundService(peerNameRef.current);
        if (cancelled) {
          return;
        }
        await LocalP2P.setSpeakerphoneOn(true);
        unsubscribeInbox = subscribeSignalingInbox(message => {
          void session.handleSignalingMessage(message);
        });
        await session.start();
        if (cancelled) {
          return;
        }
        lastPongAtRef.current = Date.now();
        if (mode === 'client') {
          await LocalP2P.sendMessage({
            type: 'ping',
            from: deviceName,
            payload: createCallReadyPayload(),
            timestamp: Date.now(),
          });
        } else {
          await sleep(400);
          if (!cancelled && !everConnectedRef.current) {
            await session.resendLocalOffer();
          }
        }
      } catch (err) {
        if (!cancelled) {
          failCallRef.current(
            'webrtc_error',
            err instanceof Error ? err.message : String(err),
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(negotiationTimer);
      clearInterval(heartbeatTimer);
      appSub.remove();
      nativeSub.remove();
      unsubscribeInbox?.();
      void session.close();
      if (sessionRef.current === session) {
        sessionRef.current = null;
      }
      fgsStopTimer = setTimeout(() => {
        if (sessionRef.current == null) {
          void LocalP2P.stopCallForegroundService().catch(() => undefined);
        }
      }, 350);
      void fgsStopTimer;
    };
  }, [deviceName, dispatch, enabled, mode]);

  const toggleMic = useCallback(() => {
    setMedia(prev => {
      const next = !prev.micEnabled;
      sessionRef.current?.setMicEnabled(next);
      return {...prev, micEnabled: next};
    });
  }, []);

  const toggleCamera = useCallback(() => {
    setMedia(prev => {
      const next = !prev.cameraEnabled;
      sessionRef.current?.setCameraEnabled(next);
      return {...prev, cameraEnabled: next};
    });
  }, []);

  const flipCamera = useCallback(() => {
    void (async () => {
      const usingFront = await sessionRef.current?.switchCamera();
      if (usingFront == null) {
        return;
      }
      setMedia(prev => ({...prev, usingFrontCamera: usingFront}));
    })();
  }, []);

  const toggleSpeaker = useCallback(() => {
    setMedia(prev => {
      const next = !prev.speakerOn;
      void LocalP2P.setSpeakerphoneOn(next).catch(() => undefined);
      return {...prev, speakerOn: next};
    });
  }, []);

  const endCall = useCallback(async () => {
    endedRef.current = true;
    reconnectingRef.current = false;
    dispatch({type: 'END'});
    clearSignalingInbox();
    try {
      await LocalP2P.sendMessage({
        type: 'leave',
        from: deviceName,
        timestamp: Date.now(),
      });
    } catch {
      // Peer may already be gone.
    }
    await sessionRef.current?.close();
    try {
      await LocalP2P.stopCallForegroundService();
    } catch {
      // Native service may already be stopped.
    }
    try {
      await LocalP2P.disconnect();
    } catch {
      // Connection may already be closed.
    }
  }, [deviceName, dispatch]);

  return {
    localStream,
    remoteStream,
    connectionState,
    callState: machine.state,
    failureReason: machine.failureReason ?? endingReason,
    media,
    error,
    toggleMic,
    toggleCamera,
    flipCamera,
    toggleSpeaker,
    endCall,
  };
}
